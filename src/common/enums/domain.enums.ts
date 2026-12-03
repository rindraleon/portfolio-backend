export enum ContentStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export enum UserRole {
  ADMIN = 'ADMIN',
  EDITOR = 'EDITOR',
  VIEWER = 'VIEWER',
}

export enum ContactMessageStatus {
  NEW = 'NEW',
  READ = 'READ',
  REPLIED = 'REPLIED',
  ARCHIVED = 'ARCHIVED',
}

export enum EmailDeliveryStatus {
  PENDING = 'PENDING',
  SENT = 'SENT',
  FAILED = 'FAILED',
}

export enum EducationType {
  EDUCATION = 'EDUCATION',
  CERTIFICATION = 'CERTIFICATION',
}

export enum MediaFolder {
  PROJECTS = 'projects',
  GALLERY = 'gallery',
  PROFILE = 'profile',
  LOGOS = 'logos',
  CV = 'cv',
  GENERAL = 'general',
}
