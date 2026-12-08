import 'dotenv/config';
import * as bcrypt from 'bcrypt';
import dataSource from './data-source';
import { Category } from '../categories/entities/category.entity';
import { ContentStatus, EducationType, UserRole } from '../common/enums/domain.enums';
import { Education } from '../education/entities/education.entity';
import { Experience } from '../experiences/entities/experience.entity';
import { Profile } from '../profile/entities/profile.entity';
import { Project } from '../projects/entities/project.entity';
import { SiteSetting } from '../settings/entities/site-setting.entity';
import { Skill } from '../skills/entities/skill.entity';
import { Technology } from '../technologies/entities/technology.entity';
import { User } from '../users/entities/user.entity';

async function seed(): Promise<void> {
  await dataSource.initialize();
  await dataSource.runMigrations();

  const userRepo = dataSource.getRepository(User);
  const categoryRepo = dataSource.getRepository(Category);
  const techRepo = dataSource.getRepository(Technology);
  const projectRepo = dataSource.getRepository(Project);
  const skillRepo = dataSource.getRepository(Skill);
  const expRepo = dataSource.getRepository(Experience);
  const eduRepo = dataSource.getRepository(Education);
  const profileRepo = dataSource.getRepository(Profile);
  const settingRepo = dataSource.getRepository(SiteSetting);

  // 1. Administrateur initial (développement / tests uniquement)
  const isProduction = process.env.NODE_ENV === 'production';
  const allowSeedAdmin = !isProduction || process.env.SEED_ADMIN_ENABLED === 'true';

  if (allowSeedAdmin) {
    const adminEmail = (process.env.SEED_ADMIN_EMAIL || 'admin@rindraleon.dev').toLowerCase();
    const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'AdminPortfolio!2026';
    const adminName = process.env.SEED_ADMIN_NAME || 'Rindra Léon';

    const existingAdmin = await userRepo.findOne({ where: { email: adminEmail } });
    if (!existingAdmin) {
      const hash = await bcrypt.hash(adminPassword, 12);
      await userRepo.save(
        userRepo.create({
          email: adminEmail,
          fullName: adminName,
          passwordHash: hash,
          role: UserRole.ADMIN,
          isActive: true,
        }),
      );
      console.log(`Admin créé : ${adminEmail}`);
    }
  } else {
    console.log(
      'Création de l’administrateur ignorée (NODE_ENV=production). Utilisez `npm run create-admin`.',
    );
  }

  // 2. Catégories
  const categoriesData = [
    {
      name: 'Full-stack',
      slug: 'full-stack',
      description: 'Plateformes web complètes Frontend + API + Base de données',
      color: '#22c55e',
      displayOrder: 1,
    },
    {
      name: 'React & Next.js',
      slug: 'react',
      description: 'Applications web modernes en React, Next.js et TypeScript',
      color: '#4ade80',
      displayOrder: 2,
    },
    {
      name: 'Angular',
      slug: 'angular',
      description: 'Tableaux de bord et applications d’entreprise Angular',
      color: '#f87171',
      displayOrder: 3,
    },
    {
      name: 'Flutter',
      slug: 'flutter',
      description: 'Applications mobiles cross-platform iOS & Android',
      color: '#2dd4bf',
      displayOrder: 4,
    },
  ];

  const categoriesMap = new Map<string, Category>();
  for (const item of categoriesData) {
    let entity = await categoryRepo.findOne({ where: { slug: item.slug } });
    if (!entity) {
      entity = await categoryRepo.save(categoryRepo.create(item));
    }
    categoriesMap.set(item.slug, entity);
  }

  // 3. Technologies
  const techData = [
    {
      name: 'TypeScript',
      slug: 'typescript',
      category: 'Langages',
      color: '#3178c6',
      displayOrder: 1,
    },
    { name: 'React', slug: 'react', category: 'Frontend', color: '#61dafb', displayOrder: 2 },
    { name: 'Next.js', slug: 'nextjs', category: 'Frontend', color: '#e5e5e5', displayOrder: 3 },
    { name: 'Angular', slug: 'angular', category: 'Frontend', color: '#dd0031', displayOrder: 4 },
    {
      name: 'Tailwind CSS',
      slug: 'tailwind-css',
      category: 'Frontend',
      color: '#38bdf8',
      displayOrder: 5,
    },
    { name: 'Vite', slug: 'vite', category: 'Frontend', color: '#a855f7', displayOrder: 6 },
    { name: 'NestJS', slug: 'nestjs', category: 'Backend', color: '#e0234e', displayOrder: 7 },
    {
      name: 'PostgreSQL',
      slug: 'postgresql',
      category: 'Base de données',
      color: '#336791',
      displayOrder: 8,
    },
    { name: 'TypeORM', slug: 'typeorm', category: 'Backend', color: '#f97316', displayOrder: 9 },
    { name: 'Flutter', slug: 'flutter', category: 'Mobile', color: '#02569b', displayOrder: 10 },
    { name: 'Dart', slug: 'dart', category: 'Langages', color: '#0175c2', displayOrder: 11 },
    { name: 'Docker', slug: 'docker', category: 'DevOps', color: '#2496ed', displayOrder: 12 },
    {
      name: 'MinIO / S3',
      slug: 'minio-s3',
      category: 'Infrastructure',
      color: '#c72e49',
      displayOrder: 13,
    },
  ];

  const techMap = new Map<string, Technology>();
  for (const item of techData) {
    let entity = await techRepo.findOne({ where: { slug: item.slug } });
    if (!entity) {
      entity = await techRepo.save(techRepo.create(item));
    }
    techMap.set(item.slug, entity);
  }

  const pickTechs = (slugs: string[]) =>
    slugs.map((s) => techMap.get(s)).filter((t): t is Technology => Boolean(t));

  // 4. Projets authentiques du portfolio de Rindra Léon
  const projectsData = [
    {
      title: 'Plateforme ESSG & Back-office',
      slug: 'essg-platform',
      shortDescription:
        'Écosystème numérique institutionnel complet pour l’Université de Fianarantsoa : site public, back-office React/Base UI et API NestJS/PostgreSQL.',
      role: 'Développeur Full-stack',
      year: '2026',
      client: 'ESSG — Université de Fianarantsoa',
      status: ContentStatus.PUBLISHED,
      featured: true,
      displayOrder: 1,
      context:
        "L'École Supérieure des Sciences de Gestion (ESSG) souhaitait moderniser sa présence en ligne et digitaliser la gestion des admissions, formations, résultats, actualités et partenaires.",
      problem:
        'Les contenus institutionnels et les dossiers d’admission étaient gérés manuellement sans outil centralisé, ralentissant la publication d’informations fiables aux étudiants.',
      objectives: [
        'Centraliser l’administration des formations, mentions, résultats et actualités dans un back-office sécurisé.',
        'Offrir une vitrine institutionnelle rapide, accessible et optimisée pour le référencement.',
        'Assurer la traçabilité complète via journal d’activité, RBAC et stockage objet MinIO.',
      ],
      architecture:
        'Architecture découplée en 3 dépôts : Front-office React/Vite orienté conversion, Back-office React 19 + Base UI + Tailwind CSS 4 + TanStack Query, et Backend NestJS + PostgreSQL + TypeORM + MinIO + Nodemailer.',
      features: [
        'Back-office complet avec authentification JWT + Refresh Token HttpOnly et RBAC',
        'Gestion des admissions, résultats, formations, actualités et partenaires',
        'Optimisation automatique des images en WebP et stockage S3/MinIO',
        'Journal d’activité en temps réel et notifications SMTP automatisées',
      ],
      results: [
        'Réduction drastique du temps de publication des résultats et actualités',
        'Administration autonome sans intervention développeur',
        'Pipeline CI/CD conteneurisé avec Docker',
      ],
      coverImageUrl:
        'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [
        {
          url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1200&h=800&fit=crop&auto=format',
          caption: 'Tableau de bord et indicateurs analytiques du back-office ESSG',
          alt: 'Dashboard ESSG',
        },
        {
          url: 'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&h=800&fit=crop&auto=format',
          caption: 'Espace public institutionnel responsive',
          alt: 'Front-office ESSG',
        },
      ],
      githubUrl: 'https://github.com/rindraleon/essg-back-office',
      demoUrl: 'https://rindra-leon.vercel.app/',
      category: categoriesMap.get('full-stack') ?? null,
      technologies: pickTechs([
        'typescript',
        'react',
        'tailwind-css',
        'nestjs',
        'postgresql',
        'minio-s3',
      ]),
    },
    {
      title: 'E-Commerce Full-stack',
      slug: 'e-commerce-fullstack',
      shortDescription:
        'Application e-commerce complète alliant interface React performante, API REST NestJS sécurisée, PostgreSQL et déploiement Docker.',
      role: 'Développeur Full-stack',
      year: '2026',
      client: 'Projet Commercial',
      status: ContentStatus.PUBLISHED,
      featured: true,
      displayOrder: 2,
      context:
        'Conception d’une boutique en ligne modulaire capable de gérer un catalogue multi-catégories, des paniers persistants et un tunnel de commande fiable.',
      problem:
        'Besoin d’une architecture propre séparant clairement les responsabilités métier entre catalogue, commandes, authentification et administration des stocks.',
      objectives: [
        'Garantir l’intégrité transactionnelle des commandes et des stocks sous PostgreSQL.',
        'Fournir une expérience de navigation fluide mobile-first côté acheteur.',
        'Simplifier le déploiement reproductible via Docker Compose.',
      ],
      architecture:
        'Frontend React + TypeScript consommant une API REST NestJS documentée Swagger, persistance PostgreSQL via TypeORM avec migrations versionnées et conteneurisation Docker.',
      features: [
        'Catalogue filtrable avec recherche instantanée et fiches produits détaillées',
        'Gestion du panier, des commandes et des comptes clients avec JWT',
        'API REST NestJS typée, validée et documentée sous Swagger',
        'Déploiement conteneurisé prêt pour la production',
      ],
      results: [
        'Architecture évolutive prête à accueillir des passerelles de paiement locales et internationales',
        'Temps de chargement réduit grâce au découpage par modules',
      ],
      coverImageUrl:
        'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [
        {
          url: 'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1200&h=800&fit=crop&auto=format',
          caption: 'Parcours client et gestion du panier',
          alt: 'E-Commerce UI',
        },
      ],
      githubUrl: 'https://github.com/rindraleon/e-commerce',
      category: categoriesMap.get('full-stack') ?? null,
      technologies: pickTechs(['typescript', 'react', 'nestjs', 'postgresql', 'typeorm', 'docker']),
    },
    {
      title: 'Admin Dashboard Angular',
      slug: 'admin-dashboard-angular',
      shortDescription:
        'Tableau de bord administrateur d’entreprise développé sous Angular et Tailwind CSS avec composants strictement typés.',
      role: 'Développeur Frontend Angular',
      year: '2026',
      client: 'Application Interne',
      status: ContentStatus.PUBLISHED,
      featured: true,
      displayOrder: 3,
      context:
        'Création d’un socle d’administration modulaire pour piloter des indicateurs opérationnels et gérer des ressources métiers.',
      problem:
        'Manque de cohérence visuelle et de réutilisabilité entre plusieurs interfaces de gestion internes.',
      objectives: [
        'Standardiser les tableaux de données, filtres et formulaires dans une bibliothèque de composants Angular.',
        'Optimiser la lisibilité des KPI sur écran desktop et tablette.',
      ],
      architecture:
        'Architecture Angular standalone components, gestion d’état réactive, stylage utilitaire Tailwind CSS et typage TypeScript strict.',
      features: [
        'Composants réutilisables et typés (tables, cartes KPI, filtres, modales)',
        'Navigation latérale responsive et gestion des thèmes',
        'Validation de formulaires réactifs',
      ],
      results: ['Base UI réutilisable accélérant le développement de nouveaux modules métier'],
      coverImageUrl:
        'https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [],
      githubUrl: 'https://github.com/rindraleon/admin-dashboard',
      category: categoriesMap.get('angular') ?? null,
      technologies: pickTechs(['angular', 'typescript', 'tailwind-css']),
    },
    {
      title: 'Front Office ESSG',
      slug: 'front-office-essg',
      shortDescription:
        'Portail public de l’ESSG orienté conversion et information pour les candidats et étudiants.',
      role: 'Développeur Frontend',
      year: '2026',
      client: 'ESSG — Université de Fianarantsoa',
      status: ContentStatus.PUBLISHED,
      featured: true,
      displayOrder: 4,
      context:
        'Vitrine institutionnelle permettant aux candidats de découvrir les mentions, parcours et modalités d’admission de l’établissement.',
      problem:
        'Permettre une navigation claire sur mobile avec une bande passante modérée tout en présentant un grand volume d’informations académiques.',
      objectives: [
        'Offrir un parcours candidat limpide jusqu’à la pré-inscription.',
        'Consommer dynamiquement les contenus publiés depuis le CMS back-office.',
      ],
      architecture:
        'Application React + Vite + TypeScript connectée à l’API REST ESSG avec chargement progressif des médias.',
      features: [
        'Présentation dynamique des formations, mentions et actualités',
        'Parcours d’admission guidé et responsive',
        'Performance optimale et accessibilité clavier',
      ],
      results: ['Meilleure lisibilité de l’offre de formation auprès des bacheliers'],
      coverImageUrl:
        'https://images.unsplash.com/photo-1498050108023-c5249f4df085?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [],
      githubUrl: 'https://github.com/rindraleon/front-office-essg',
      category: categoriesMap.get('react') ?? null,
      technologies: pickTechs(['react', 'vite', 'typescript', 'tailwind-css']),
    },
    {
      title: 'Ny Tahirinay',
      slug: 'ny-tahirinay',
      shortDescription:
        'Application mobile Flutter de gestion transparente des cotisations, trésorerie et membres d’association.',
      role: 'Développeur Mobile Flutter',
      year: '2026',
      client: 'Association Ny Tahirinay',
      status: ContentStatus.PUBLISHED,
      featured: false,
      displayOrder: 5,
      context:
        'Digitalisation du suivi financier d’une association afin de remplacer les cahiers papier sujets aux erreurs de saisie.',
      problem:
        'Difficulté à suivre les paiements mensuels des membres et à générer un bilan de trésorerie instantané.',
      objectives: [
        'Enregistrer facilement chaque cotisation depuis un smartphone.',
        'Visualiser l’état à jour des cotisations par membre et par période.',
      ],
      architecture:
        'Application cross-platform Flutter & Dart structurée par couches (présentation, logique métier, persistance).',
      features: [
        'Suivi nominatif des cotisations et historiques de versements',
        'Tableau de bord de trésorerie clair et immédiat',
        'Interface fluide conçue pour un usage quotidien sur Android',
      ],
      results: ['Fiabilisation complète du suivi associatif et gain de temps pour les trésoriers'],
      coverImageUrl:
        'https://images.unsplash.com/photo-1554224155-6726b3ff858f?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [],
      githubUrl: 'https://github.com/rindraleon/Ny-tahirinay',
      category: categoriesMap.get('flutter') ?? null,
      technologies: pickTechs(['flutter', 'dart']),
    },
    {
      title: 'Antsan’ny Fitia',
      slug: 'antsan-ny-fitia',
      shortDescription:
        'Application mobile Flutter de répertoire de chants et paroles avec recherche rapide hors-ligne.',
      role: 'Développeur Mobile Flutter',
      year: '2026',
      client: 'Chorale Antsan’ny Fitia',
      status: ContentStatus.PUBLISHED,
      featured: false,
      displayOrder: 6,
      context:
        'Mettre à disposition des choristes et fidèles un recueil numérique accessible instantanément sans connexion internet.',
      problem:
        'Les recueils imprimés s’abîment et rendent difficile la recherche rapide d’un chant par numéro ou extrait de paroles.',
      objectives: [
        'Permettre la recherche instantanée par titre, numéro ou mot-clé.',
        'Assurer un confort de lecture optimal en mode sombre et clair.',
      ],
      architecture: 'Application Flutter/Dart 100% offline-first avec indexation locale rapide.',
      features: [
        'Recherche plein texte ultra-rapide',
        'Gestion des favoris et taille de police ajustable',
        'Fonctionnement intégral hors-ligne',
      ],
      results: ['Adoption immédiate par les membres de la chorale lors des répétitions'],
      coverImageUrl:
        'https://images.unsplash.com/photo-1514320291840-2e0a9bf2a9ae?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [],
      githubUrl: 'https://github.com/rindraleon/Antsan-ny-fitia',
      category: categoriesMap.get('flutter') ?? null,
      technologies: pickTechs(['flutter', 'dart']),
    },
    {
      title: 'Ny Paroasinay',
      slug: 'ny-paroasinay',
      shortDescription:
        'Application mobile Flutter dédiée à la gestion budgétaire et au suivi comptable paroissial.',
      role: 'Développeur Mobile Flutter',
      year: '2026',
      client: 'Gestion Paroissiale',
      status: ContentStatus.PUBLISHED,
      featured: false,
      displayOrder: 7,
      context:
        'Outil de pilotage des recettes, dépenses et budgets annuels pour les responsables financiers paroissiaux.',
      problem:
        'Manque de visibilité consolidée entre les différentes rubriques budgétaires tout au long de l’année.',
      objectives: [
        'Saisir rapidement les entrées et sorties par catégorie budgétaire.',
        'Consulter le solde et les écarts par rapport au prévisionnel.',
      ],
      architecture: 'Application mobile Flutter/Dart avec modélisation comptable structurée.',
      features: [
        'Suivi des budgets prévisionnels vs réalisés',
        'Catégorisation des recettes et dépenses',
        'Synthèses financières lisibles',
      ],
      results: ['Meilleure transparence financière et suivi simplifié'],
      coverImageUrl:
        'https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [],
      githubUrl: 'https://github.com/rindraleon/ny-paroasinay',
      category: categoriesMap.get('flutter') ?? null,
      technologies: pickTechs(['flutter', 'dart']),
    },
    {
      title: 'Fanambi Connect',
      slug: 'fanambi-connect',
      shortDescription:
        'Interface web moderne construite avec React, Vite et composants accessibles.',
      role: 'Développeur Frontend',
      year: '2026',
      client: 'Fanambi',
      status: ContentStatus.PUBLISHED,
      featured: false,
      displayOrder: 8,
      context:
        'Développement d’une interface web soignée privilégiant l’accessibilité et la rapidité.',
      problem: 'Concevoir un socle UI cohérent et maintenable à partir des besoins produit.',
      objectives: [
        'Créer des composants accessibles conformes aux standards ARIA.',
        'Assurer une excellente réactivité sur tous les écrans.',
      ],
      architecture: 'React + Vite + TypeScript + Tailwind CSS.',
      features: [
        'Système de composants UI accessibles',
        'Design responsive moderne',
        'Code TypeScript strict',
      ],
      results: ['Interface fluide et aisément extensible'],
      coverImageUrl:
        'https://images.unsplash.com/photo-1558655146-9f40138edfeb?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [],
      githubUrl: 'https://github.com/rindraleon/fanambi-connect',
      category: categoriesMap.get('react') ?? null,
      technologies: pickTechs(['react', 'vite', 'typescript', 'tailwind-css']),
    },
    {
      title: 'Blu Azur Integration',
      slug: 'blu-azur-integration',
      shortDescription:
        'Intégration pixel-perfect d’une maquette web responsive mobile-first en React et Tailwind CSS.',
      role: 'Intégrateur Web & Frontend',
      year: '2025',
      client: 'Blu Azur',
      status: ContentStatus.PUBLISHED,
      featured: false,
      displayOrder: 9,
      context:
        'Transformation fidèle d’une maquette graphique exigeante en application React performante.',
      problem:
        'Respecter chaque détail typographique et d’espacement sur mobile, tablette et desktop.',
      objectives: [
        'Fidélité visuelle absolue à la maquette.',
        'Optimisation des performances de rendu et des images.',
      ],
      architecture: 'React + Tailwind CSS avec composants sémantiques HTML5.',
      features: [
        'Intégration fidèle pixel-perfect',
        'Approche responsive mobile-first',
        'Animations légères et soignées',
      ],
      results: ['Livraison rapide conforme aux attentes design'],
      coverImageUrl:
        'https://images.unsplash.com/photo-1467232004584-a241de8bcf5d?w=1200&h=800&fit=crop&auto=format',
      galleryImages: [],
      githubUrl: 'https://github.com/rindraleon/blu-azur-integration',
      category: categoriesMap.get('react') ?? null,
      technologies: pickTechs(['react', 'tailwind-css', 'typescript']),
    },
  ];

  for (const item of projectsData) {
    const existing = await projectRepo.findOne({ where: { slug: item.slug } });
    if (!existing) {
      await projectRepo.save(
        projectRepo.create({
          ...item,
          categoryId: item.category?.id ?? null,
          publishedAt: new Date(),
        }),
      );
    }
  }

  // 5. Compétences techniques
  const existingSkillsCount = await skillRepo.count();
  if (existingSkillsCount === 0) {
    const skillsData = [
      {
        name: 'React & Next.js',
        category: 'Frontend',
        level: 94,
        yearsOfExperience: 3.5,
        description: 'App Router, SSR/ISR, hooks avancés, performance et accessibilité',
        displayOrder: 1,
      },
      {
        name: 'TypeScript',
        category: 'Frontend',
        level: 92,
        yearsOfExperience: 3.5,
        description: 'Typage strict, architecture maintenable, contrats API partagés',
        displayOrder: 2,
      },
      {
        name: 'Tailwind CSS & Design Systems',
        category: 'Frontend',
        level: 95,
        yearsOfExperience: 3.5,
        description: 'Base UI, interfaces accessibles, responsive mobile-first, animations Motion',
        displayOrder: 3,
      },
      {
        name: 'Angular',
        category: 'Frontend',
        level: 82,
        yearsOfExperience: 2,
        description: 'Tableaux de bord métier, composants typés et formulaires réactifs',
        displayOrder: 4,
      },
      {
        name: 'NestJS & API REST',
        category: 'Backend',
        level: 90,
        yearsOfExperience: 3,
        description: 'Architecture modulaire, JWT/RBAC, Swagger, validation, sécurité',
        displayOrder: 5,
      },
      {
        name: 'PostgreSQL & TypeORM',
        category: 'Backend',
        level: 88,
        yearsOfExperience: 3,
        description: 'Modélisation relationnelle, migrations strictes, requêtes optimisées',
        displayOrder: 6,
      },
      {
        name: 'Flutter & Dart',
        category: 'Mobile',
        level: 86,
        yearsOfExperience: 2.5,
        description: 'Applications iOS & Android cross-platform fluides et hors-ligne',
        displayOrder: 7,
      },
      {
        name: 'Docker, MinIO & CI/CD',
        category: 'DevOps',
        level: 80,
        yearsOfExperience: 2,
        description: 'Conteneurisation, stockage S3/MinIO, déploiement continu et monitoring',
        displayOrder: 8,
      },
    ];
    await skillRepo.save(skillsData.map((s) => skillRepo.create(s)));
  }

  // 6. Expériences professionnelles
  const existingExpCount = await expRepo.count();
  if (existingExpCount === 0) {
    const expData = [
      {
        role: 'Développeur Full-stack (React / NestJS)',
        company: 'ESSG — Université de Fianarantsoa',
        location: 'Fianarantsoa, Madagascar',
        employmentType: 'Mission / Projet Institutionnel',
        startDate: '2025-01',
        endDate: null,
        isCurrent: true,
        summary:
          'Conception et développement complet de l’écosystème numérique ESSG : vitrine publique, back-office CMS et API NestJS/PostgreSQL.',
        highlights: [
          'Architecture et développement du back-office en React 19, Base UI, Tailwind CSS 4 et TanStack Query',
          'Développement d’une API NestJS sécurisée (JWT, Refresh Token HttpOnly, RBAC, Swagger, MinIO, Nodemailer)',
          'Mise en place des migrations PostgreSQL, optimisation WebP et déploiement conteneurisé',
        ],
        technologies: ['React', 'TypeScript', 'Tailwind CSS', 'NestJS', 'PostgreSQL', 'MinIO'],
        status: ContentStatus.PUBLISHED,
        displayOrder: 1,
      },
      {
        role: 'Développeur Frontend & Mobile Freelance',
        company: 'Projets Clients & Associations',
        location: 'Madagascar (Remote)',
        employmentType: 'Indépendant',
        startDate: '2023-06',
        endDate: null,
        isCurrent: true,
        summary:
          'Accompagnement d’organisations et d’entreprises dans la conception d’applications web et mobiles sur mesure.',
        highlights: [
          'Développement d’applications mobiles Flutter/Dart (Ny Tahirinay, Ny Paroasinay, Antsan’ny Fitia)',
          'Intégrations web pixel-perfect (Blu Azur, Fanambi Connect) et tableaux de bord Angular',
          'Développement d’une solution E-Commerce Full-stack React / NestJS / PostgreSQL / Docker',
        ],
        technologies: ['Next.js', 'React', 'Angular', 'Flutter', 'Dart', 'Docker'],
        status: ContentStatus.PUBLISHED,
        displayOrder: 2,
      },
    ];
    await expRepo.save(expData.map((e) => expRepo.create(e)));
  }

  // 7. Formations & Certifications
  const existingEduCount = await eduRepo.count();
  if (existingEduCount === 0) {
    const eduData = [
      {
        title: 'Formation Supérieure en Informatique & Génie Logiciel',
        institution: 'Université de Fianarantsoa',
        location: 'Fianarantsoa, Madagascar',
        type: EducationType.EDUCATION,
        startDate: '2021',
        endDate: '2025',
        isCurrent: false,
        description:
          'Spécialisation en développement d’applications web, mobiles, bases de données relationnelles et architecture logicielle.',
        status: ContentStatus.PUBLISHED,
        displayOrder: 1,
      },
      {
        title: 'Architecture Full-stack TypeScript (React, Next.js & NestJS)',
        institution: 'Formation Continue & Veille Technique',
        location: 'En ligne',
        type: EducationType.CERTIFICATION,
        startDate: '2025',
        endDate: '2026',
        isCurrent: false,
        description:
          'Bonnes pratiques de sécurité applicative (OWASP, JWT/RBAC), migrations PostgreSQL, tests automatisés et SEO technique.',
        status: ContentStatus.PUBLISHED,
        displayOrder: 2,
      },
    ];
    await eduRepo.save(eduData.map((e) => eduRepo.create(e)));
  }

  // 8. Profil personnel authentique de Rindra Léon
  const existingProfile = await profileRepo.find({ take: 1 });
  if (existingProfile.length === 0) {
    await profileRepo.save(
      profileRepo.create({
        fullName: 'Rindra Léon',
        headline: 'Développeur Frontend & Full-stack',
        heroTagline:
          'Je conçois des applications web et mobiles performantes avec TypeScript, React, Next.js, Angular et NestJS. Je transforme vos idées en solutions numériques concrètes.',
        bio: "Développeur full-stack spécialisé dans la création d'applications web et mobiles. Chaque projet est une opportunité de créer des solutions innovantes, rapides et élégantes.",
        secondaryBio:
          "Ma pratique couvre le développement frontend avec TypeScript, React, Next.js et Angular, les applications mobiles avec Flutter, ainsi que l'architecture backend NestJS & PostgreSQL. Je crois en des solutions robustes, maintenables et centrées sur l'utilisateur.",
        avatarUrl: 'https://raw.githubusercontent.com/rindraleon/profil/main/portfolio.png',
        heroBackgroundUrl:
          'https://images.unsplash.com/photo-1558627563-3e383cddc94a?w=1920&h=1200&fit=crop&auto=format',
        email: 'rindra.leon@gmail.com',
        phone: '+261 34 29 340 64',
        location: 'Madagascar',
        isAvailable: true,
        availabilityText: 'Disponible pour de nouveaux projets',
        githubUrl: 'https://github.com/rindraleon',
        linkedinUrl: 'https://linkedin.com/in/rindraleon',
        websiteUrl: 'https://rindra-leon.vercel.app',
        heroStats: [
          { value: '15+', label: 'Projets GitHub' },
          { value: '3+', label: "Années d'Expérience" },
          { value: '5+', label: 'Langages Maîtrisés' },
          { value: '100%', label: 'Projets Livrés' },
        ],
        services: [
          {
            num: '01',
            name: 'Développement Web',
            description:
              'Sites et applications web modernes avec Next.js, React, Angular et TypeScript, pensés mobile-first et ultra-performants.',
          },
          {
            num: '02',
            name: 'Interfaces & Design Systems',
            description:
              'Intégration de maquettes exigeantes, design systems et composants UI accessibles avec Tailwind CSS et Base UI.',
          },
          {
            num: '03',
            name: 'Applications Mobiles',
            description:
              'Applications iOS et Android cross-platform avec Flutter et Dart pour une expérience fluide et fiable.',
          },
          {
            num: '04',
            name: 'Full-stack & API Sécurisées',
            description:
              'Du frontend au backend (NestJS, PostgreSQL, TypeORM, MinIO) pour des plateformes complètes, sécurisées et scalables.',
          },
          {
            num: '05',
            name: 'Applications Métier & Back-offices',
            description:
              'Outils d’administration sur mesure, gestion, comptabilité et automatisation des processus spécifiques à votre organisation.',
          },
        ],
        processSteps: [
          {
            num: '01',
            title: 'Analyse des Besoins',
            description:
              'Comprendre votre métier, vos utilisateurs, vos objectifs prioritaires et les contraintes techniques.',
          },
          {
            num: '02',
            title: 'Architecture & Design',
            description:
              'Conception du modèle de données, de l’API REST et d’une interface moderne centrée sur l’expérience utilisateur.',
          },
          {
            num: '03',
            title: 'Développement & Qualité',
            description:
              'Implémentation propre en TypeScript strict, tests automatisés, optimisation SEO et revue de sécurité.',
          },
          {
            num: '04',
            title: 'Déploiement & Suivi',
            description:
              'Mise en production conteneurisée, documentation complète, transfert de compétences et accompagnement continu.',
          },
        ],
        testimonials: [
          {
            quote:
              'Rindra a développé notre site web avec professionnalisme et réactivité. Le résultat est exactement ce que nous attendions.',
            author: 'ESSG Team',
            role: 'Université de Fianarantsoa',
            avatarUrl:
              'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=200&h=200&fit=crop&auto=format',
          },
          {
            quote:
              "Excellente maîtrise de Flutter et Dart. L'application mobile commandée fonctionne parfaitement au quotidien.",
            author: 'Association Ny Tahirinay',
            role: 'Client Mobile',
            avatarUrl:
              'https://images.unsplash.com/photo-1552664730-d307ca884978?w=200&h=200&fit=crop&auto=format',
          },
          {
            quote:
              'Un développeur talentueux qui comprend vite les besoins métiers et livre des solutions propres et maintenables.',
            author: 'Client E-Commerce',
            role: 'Projet Commercial',
            avatarUrl:
              'https://images.unsplash.com/photo-1600880292203-757bb62b4baf?w=200&h=200&fit=crop&auto=format',
          },
        ],
        clients: ['ESSG', 'Ny Tahirinay', "Antsan'ny Fitia", 'Cantine SFA', 'Blu Azur', 'Fanambi'],
        highlights: [
          { title: '15+ Dépôts Publics', category: 'GitHub' },
          { title: 'Projets Variés', category: 'Web · Mobile · Full-stack' },
          { title: 'Contributeur Actif', category: 'Open Source' },
        ],
      }),
    );
  }

  // 9. Paramètres & SEO
  const existingSettings = await settingRepo.find({ take: 1 });
  if (existingSettings.length === 0) {
    await settingRepo.save(
      settingRepo.create({
        siteName: 'Rindra Léon — Portfolio',
        siteTagline: 'Développeur Frontend & Full-stack',
        siteUrl: 'https://rindra-leon.vercel.app',
        accentColor: '#22c55e',
        maintenanceMode: false,
        showTestimonials: true,
        showProcess: true,
        showServices: true,
        showAvailability: true,
        seoTitle: 'Rindra Léon — Développeur Frontend & Full-stack | Portfolio',
        seoDescription:
          'Portfolio de Rindra Léon, développeur frontend et full-stack basé à Madagascar. Applications web et mobiles modernes en TypeScript, Next.js, React, Angular, NestJS et Flutter.',
        seoKeywords: [
          'Rindra Léon',
          'développeur frontend',
          'développeur full-stack',
          'Next.js',
          'React',
          'NestJS',
          'PostgreSQL',
          'TypeScript',
          'Flutter',
          'Madagascar',
        ],
        ogImageUrl: 'https://rindra-leon.vercel.app/og-image.jpg',
        canonicalUrl: 'https://rindra-leon.vercel.app/',
        robotsIndex: true,
        robotsFollow: true,
        footerText: '© Rindra Léon — Développeur Frontend & Full-stack basé à Madagascar.',
      }),
    );
  }

  console.log('Seed exécuté avec succès !');
  await dataSource.destroy();
}

seed().catch((err) => {
  console.error('Erreur lors du seed :', err);
  process.exit(1);
});
