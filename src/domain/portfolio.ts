/**
 * Domain layer — pure entities describing the portfolio.
 * No framework, DOM or rendering imports are allowed in this folder.
 */

export interface Link {
  readonly label: string;
  readonly href: string;
}

export interface Stat {
  readonly value: string;
  readonly label: string;
}

export interface Profile {
  readonly name: string;
  readonly role: string;
  readonly location: string;
  readonly email: string;
  readonly headline: string;
  readonly summary: string;
  readonly availability: string;
  readonly resumeHref: string;
  readonly socials: readonly Link[];
}

export interface Capability {
  readonly title: string;
  readonly body: string;
}

export interface Experience {
  readonly id: string;
  readonly company: string;
  readonly role: string;
  readonly period: string;
  readonly location: string;
  readonly highlights: readonly string[];
}

export type ProjectGroup = 'fintech' | 'fleet' | 'enterprise' | 'consumer' | 'freelance';

export interface Project {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly group: ProjectGroup;
  readonly company: string;
  readonly badge: string;
  readonly reach: string;
  readonly description: string;
  readonly tags: readonly string[];
  readonly link?: Link;
}

export interface SkillGroup {
  readonly title: string;
  readonly skills: readonly string[];
}

export interface Credential {
  readonly title: string;
  readonly issuer: string;
  readonly status: string;
  readonly href?: string;
}

export interface Video {
  readonly id: string;
  readonly title: string;
  readonly place: string;
}

export interface About {
  readonly tagline: string;
  readonly paragraphs: readonly string[];
  readonly strengths: readonly Capability[];
  readonly credentials: readonly Credential[];
  readonly hobbyIntro: string;
  readonly channel: Link;
  readonly videos: readonly Video[];
}

export interface Portfolio {
  readonly profile: Profile;
  readonly stats: readonly Stat[];
  readonly capabilities: readonly Capability[];
  readonly experience: readonly Experience[];
  readonly projects: readonly Project[];
  readonly skills: readonly SkillGroup[];
  readonly about: About;
}

export const PROJECT_GROUP_LABEL: Record<ProjectGroup, string> = {
  fintech: 'Fintech & payments',
  fleet: 'Fleet & real-time systems',
  enterprise: 'Enterprise',
  consumer: 'Consumer & social',
  freelance: 'Freelance',
};

export function projectsIn(portfolio: Portfolio, groups: readonly ProjectGroup[]): Project[] {
  return portfolio.projects.filter((p) => groups.includes(p.group));
}

export function allSkills(portfolio: Portfolio): string[] {
  return portfolio.skills.flatMap((g) => g.skills);
}
