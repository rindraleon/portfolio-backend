import 'reflect-metadata';
import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import * as readline from 'node:readline';
import { UserRole } from '../common/enums/domain.enums';
import { User } from '../users/entities/user.entity';
import dataSource from './data-source';

interface CliOptions {
  email?: string;
  name?: string;
  password?: string;
  resetPassword: boolean;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 8;

function printUsage(): void {
  console.log(
    [
      'Usage : npm run create-admin -- [options]',
      '',
      'Options :',
      '  --email <email>       Email de l’administrateur (sinon demandé)',
      '  --name <nom>          Nom complet (sinon demandé)',
      '  --password <mdp>      Mot de passe (déconseillé : visible dans l’historique)',
      '  --reset-password      Met à jour le mot de passe si l’admin existe déjà',
      '  --help                Affiche cette aide',
      '',
      'Sans --password, le mot de passe est demandé de façon masquée.',
      'Variables acceptées : ADMIN_EMAIL, ADMIN_NAME, ADMIN_PASSWORD.',
    ].join('\n'),
  );
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { resetPassword: false };

  const takeValue = (index: number, flag: string): string => {
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) {
      throw new Error(`Valeur manquante pour ${flag}.`);
    }
    return value;
  };

  for (let i = 0; i < argv.length; i += 1) {
    switch (argv[i]) {
      case '--email':
        options.email = takeValue(i, '--email');
        i += 1;
        break;
      case '--name':
        options.name = takeValue(i, '--name');
        i += 1;
        break;
      case '--password':
        options.password = takeValue(i, '--password');
        i += 1;
        break;
      case '--reset-password':
        options.resetPassword = true;
        break;
      case '--help':
        printUsage();
        process.exit(0);
        break;
      default:
        if (argv[i].startsWith('--')) {
          throw new Error(`Option inconnue : ${argv[i]}`);
        }
    }
  }

  return options;
}

function ask(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const internal = rl as unknown as { _writeToOutput?: (value: string) => void };
    const originalWrite = internal._writeToOutput;

    if (originalWrite) {
      internal._writeToOutput = function writeToOutput(value: string): void {
        if (value.includes(question)) {
          originalWrite.call(rl, value);
        }
      };
    }

    rl.question(question, (answer) => {
      if (originalWrite) {
        internal._writeToOutput = originalWrite;
      }
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });
}

async function main(): Promise<void> {
  const options = parseArgs(process.argv.slice(2));

  console.log('Création / mise à jour de l’administrateur du back-office.');

  const email = (options.email ?? process.env.ADMIN_EMAIL ?? (await ask('Email admin : ')))
    .trim()
    .toLowerCase();

  if (!EMAIL_REGEX.test(email)) {
    throw new Error('Email invalide.');
  }

  const fullName = (options.name ?? process.env.ADMIN_NAME ?? (await ask('Nom complet : '))).trim();

  if (!fullName) {
    throw new Error('Le nom complet est requis.');
  }

  const suppliedPassword = options.password ?? process.env.ADMIN_PASSWORD;
  let password = suppliedPassword;

  if (!password) {
    password = await askHidden('Mot de passe (saisie masquée) : ');
    const confirmation = await askHidden('Confirmer le mot de passe : ');
    if (password !== confirmation) {
      throw new Error('Les mots de passe ne correspondent pas.');
    }
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`);
  }

  await dataSource.initialize();
  await dataSource.runMigrations();

  const repo = dataSource.getRepository(User);
  const existing = await repo.findOne({ where: { email } });
  const passwordHash = await bcrypt.hash(password, 12);

  if (existing) {
    if (!options.resetPassword) {
      throw new Error(
        `L’administrateur ${email} existe déjà. Utilisez --reset-password pour changer son mot de passe.`,
      );
    }

    existing.fullName = fullName;
    existing.passwordHash = passwordHash;
    existing.role = UserRole.ADMIN;
    existing.isActive = true;
    existing.refreshTokenHash = null;
    existing.resetPasswordTokenHash = null;
    existing.resetPasswordExpiresAt = null;
    await repo.save(existing);

    console.log(`Mot de passe de l’administrateur ${email} mis à jour.`);
  } else {
    await repo.save(
      repo.create({
        email,
        fullName,
        passwordHash,
        role: UserRole.ADMIN,
        isActive: true,
      }),
    );

    console.log(`Administrateur créé : ${email}`);
  }

  if (suppliedPassword) {
    console.warn(
      'Attention : mot de passe fourni via option/variable. Évitez de le laisser dans l’historique du shell ou dans un fichier .env.',
    );
  }

  console.log('Terminé. Changez ce mot de passe après la première connexion.');
}

main()
  .catch((error: unknown) => {
    console.error('Erreur :', error instanceof Error ? error.message : error);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (dataSource.isInitialized) {
      await dataSource.destroy();
    }
  });
