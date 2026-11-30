import type { Portfolio } from '../domain/portfolio';

/**
 * Single source of truth for all content. Both the 3D experience and the
 * classic (pre-rendered) view read from here.
 */
export const portfolio: Portfolio = {
  profile: {
    name: 'Subhodeep Sarkar',
    role: 'Senior Software Engineer · Android & Flutter',
    location: 'Kolkata, India',
    email: 'subhodeepsarkar909@gmail.com',
    headline: 'I build mobile apps that hold up, from first commit to zero-crash production.',
    summary:
      "Senior mobile engineer with 6.5+ years across Android and Flutter, and 40+ apps live on the Play Store. Fintech and payments today; real-time BLE fleet systems and a PwC-certified ATM app before that. Give me the hardest problem in your stack and I'll own it end to end.",
    availability: 'Senior Software Engineer at Calathea Finserv.',
    resumeHref: '/resume.pdf',
    socials: [
      { label: 'GitHub', href: 'https://github.com/ssubhodeep' },
      { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ssubhodeep/' },
      { label: 'Instagram', href: 'https://www.instagram.com/isubhodeepsarkar' },
      { label: 'YouTube', href: 'https://www.youtube.com/@ShySubhoVlogs' },
    ],
  },

  stats: [
    { value: '6.5+', label: 'years shipping mobile apps' },
    { value: '40+', label: 'apps live on the Play Store' },
    { value: '0%', label: 'ANR & crash rate in production' },
    { value: '5,000+', label: 'daily drivers on my fleet apps' },
    { value: '18,000+', label: 'ATMs secured by one B2B app' },
    { value: '~40%', label: 'load-time reduction delivered' },
  ],

  capabilities: [
    {
      title: 'Mobile product engineering',
      body: 'Android (Kotlin) and Flutter apps taken from architecture to store release — payment flows, BLE device integration, Clean Architecture, and the CI/CD pipelines that ship them safely.',
    },
    {
      title: 'Reliability at scale',
      body: '0% ANR and 0% crash rate across 5,000+ daily active users on safety-critical fleet apps — the standard that only shows up when architecture and performance work hold under real production load.',
    },
    {
      title: 'AI-accelerated delivery',
      body: 'GitHub Copilot and AI-assisted workflows built into day-to-day development — running multiple feature tickets in parallel without cutting corners on quality.',
    },
  ],

  experience: [
    {
      id: 'calathea',
      company: 'Calathea Finserv Private Limited',
      role: 'Senior Software Engineer',
      period: 'Aug 2026 — Present',
      location: 'India',
      highlights: [
        "Building the company's cross-platform (Android & iOS) mutual-fund investment app in Flutter, owning lumpsum, SIP, STP and SWP order flows and investor risk-profile assessment.",
        'Integrated a custom payment gateway that handles payment and authorization for investment transactions inside the app.',
        'Built portfolio import that ingests CAS (Consolidated Account Statement) PDFs through the CASParser API, so investors bring existing holdings across fund houses in one step.',
        'Architected a feature-first Clean Architecture codebase: Riverpod code generation, Dio/Retrofit clients generated from the OpenAPI spec, Freezed models, go_router multi-step flows, offline-first Hive/Isar caching of fund lists and NAVs, and encrypted auth/KYC token storage.',
        'Designing role-based investor–distributor access: investors choose or switch a distributor, distributors accept or reject requests, and one login routes each role to its own dashboard.',
      ],
    },
    {
      id: 'eld',
      company: 'ELD Mandate Biz',
      role: 'Software Engineer II – Android & Mobile',
      period: 'Jan 2024 — Apr 2026',
      location: 'California, US (Remote)',
      highlights: [
        'Shipped production features across 6 Android apps (HOS, ADAS Dashcam, Dual Dashcam, C18 360, ELD AI, ELD Mandate Portal) used daily by 5,000+ fleet drivers, sustaining 0% ANR and 0% crash rate.',
        'Reduced app load time by ~40% by profiling memory with Android Profiler, tuning WorkManager jobs and optimizing Room database access.',
        'Engineered a real-time live-streaming pipeline for ADAS dashcam feeds using AWS Kinesis and Media3/ExoPlayer.',
        'Built FMCSA-compliant, offline-first apps with a real-time BLE/GATT link to ELD hardware and zero-data-loss sync through Room and WorkManager.',
        'Built and maintained shared libraries reused across 6+ apps, raising team velocity.',
        'Set up CI/CD with GitHub Actions, Fastlane and Firebase App Distribution, and owned the full Google Play release lifecycle.',
      ],
    },
    {
      id: 'nakshatra',
      company: 'Nakshatra Technohub Pvt Ltd',
      role: 'Senior Android Developer',
      period: 'Jan 2023 — Jan 2024',
      location: 'Nashik, India',
      highlights: [
        'Key contributor to WriterSafeGuard Custodian, an enterprise secure-storage Android app deployed to 18,000+ ATMs across India and certified by PwC for security.',
        'Built HubSched from scratch, a workforce-scheduling app with background services and real-time shift management, and published it on Google Play.',
        'Led code reviews, enforced quality gates with SonarQube and drove Agile/Scrum delivery for multiple enterprise clients in Kotlin and MVVM.',
      ],
    },
    {
      id: 'rhyme',
      company: 'Rhyme Tech Pvt Ltd',
      role: 'Android Developer',
      period: 'Mar 2020 — Jan 2023',
      location: 'Bengaluru, India',
      highlights: [
        'Developed Chitchat, a video-based social Android platform with live streaming, real-time AMAs and push notifications, using Kotlin Coroutines, GraphQL, REST APIs and Firebase.',
        'Owned the full SDLC for multiple Android apps: design, Kotlin development, testing, Play Store submission and production monitoring.',
      ],
    },
  ],

  projects: [
    {
      id: 'calathea-mf',
      name: 'Mutual-fund investing app',
      icon: '📈',
      group: 'fintech',
      company: 'Calathea Finserv',
      badge: 'Flutter · in progress',
      reach: 'Android & iOS',
      description:
        'Cross-platform mutual-fund investment app — lumpsum, SIP, STP and SWP orders, risk profiling, a custom payment gateway, and one-step portfolio import from CAS statements.',
      tags: ['Flutter', 'Riverpod', 'Payments', 'Clean Arch'],
    },
    {
      id: 'eld-hos',
      name: 'ELD Mandate HOS',
      icon: '🚛',
      group: 'fleet',
      company: 'ELD Mandate Biz',
      badge: '0 ANR · 0 crash',
      reach: '5,000+ active drivers',
      description:
        'FMCSA-compliant Hours-of-Service tracking with a real-time Bluetooth Low Energy link to ELD hardware — duty status management and automated regulatory reporting.',
      tags: ['BLE', 'FMCSA', 'Kotlin', 'Coroutines', 'MVVM'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/apps/details?id=com.eldmandate.hos' },
    },
    {
      id: 'adas',
      name: 'ADAS Dashcam',
      icon: '📷',
      group: 'fleet',
      company: 'ELD Mandate Biz',
      badge: '0 ANR · 0 crash',
      reach: '500+ active users',
      description:
        'AI-assisted dashcam with driver-behaviour alerts, lane departure warnings, and forward collision detection — streaming live footage to fleet operators over AWS Kinesis.',
      tags: ['ADAS', 'AI safety', 'AWS Kinesis', 'Real-time'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/apps/details?id=com.eldmandate.adasdashcam' },
    },
    {
      id: 'dual-dashcam',
      name: 'Dual Dashcam',
      icon: '📹',
      group: 'fleet',
      company: 'ELD Mandate Biz',
      badge: '0 ANR · 0 crash',
      reach: 'Fleet safety',
      description:
        'Simultaneous front and cabin recording with live streaming, incident tagging, and remote fleet monitoring for US commercial trucking.',
      tags: ['Dual camera', 'Live stream', 'Kotlin'],
    },
    {
      id: 'c18',
      name: 'C18 360 Dashcam',
      icon: '🎥',
      group: 'fleet',
      company: 'ELD Mandate Biz',
      badge: '0 ANR · 0 crash',
      reach: '360° fleet coverage',
      description:
        'Surround-view dashcam app for the C18 hardware — multi-angle recording, real-time blind-spot monitoring, and cloud sync for post-trip analysis.',
      tags: ['360° camera', 'Multi-angle', 'Cloud sync'],
    },
    {
      id: 'eld-ai',
      name: 'ELD AI',
      icon: '🤖',
      group: 'fleet',
      company: 'ELD Mandate Biz',
      badge: 'AI-powered',
      reach: 'Live on Play Store',
      description:
        'AI companion for drivers — intelligent HOS recommendations, predictive compliance alerts, and automated logbook suggestions that reduce violation risk.',
      tags: ['AI / ML', 'HOS', 'Automation'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/apps/details?id=com.eldmandate.eld.ai' },
    },
    {
      id: 'eld-portal',
      name: 'ELD Mandate Portal',
      icon: '🖥️',
      group: 'fleet',
      company: 'ELD Mandate Biz',
      badge: 'Web + mobile',
      reach: '1,000+ fleet operators',
      description:
        'API-first fleet platform — web portal and companion app with ADAS livestream, real-time GPS tracking, geofencing, hardware purchases, and fleet analytics.',
      tags: ['REST', 'GPS', 'Geofencing', 'Web', 'Android'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/apps/details?id=biz.eldmandate.assettracker' },
    },
    {
      id: 'elevate',
      name: 'Elevate',
      icon: '💬',
      group: 'consumer',
      company: 'ELD Mandate Biz',
      badge: 'Healthcare',
      reach: 'Live on Play Store',
      description:
        'Anonymous consultancy chat connecting people in addiction recovery with certified counsellors — private, stigma-free, with confidential sessions and progress tracking.',
      tags: ['Anonymous chat', 'Healthcare', 'Firebase'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/apps/details?id=com.elevate.eldmandate' },
    },
    {
      id: 'writersafeguard',
      name: 'WriterSafeGuard Custodian',
      icon: '🏦',
      group: 'enterprise',
      company: 'Nakshatra Technohub',
      badge: 'PwC certified',
      reach: '18,000+ ATMs across India',
      description:
        'Highly secure banking custodian app deployed to enterprise clients, managing 18,000+ ATMs. PwC-certified white-label B2B solution.',
      tags: ['Fintech', 'B2B', 'Security'],
    },
    {
      id: 'hubsched',
      name: 'HubSched',
      icon: '🗓️',
      group: 'enterprise',
      company: 'Nakshatra Technohub',
      badge: 'Built from scratch',
      reach: 'Live on Play Store',
      description:
        'Workforce scheduling — shift assignments, team coordination, availability tracking, and real-time notifications.',
      tags: ['Scheduling', 'Firebase', 'MVVM'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/search?q=HubSched' },
    },
    {
      id: 'chitchat',
      name: 'Chitchat',
      icon: '🎙️',
      group: 'consumer',
      company: 'Rhyme Tech',
      badge: 'Consumer social',
      reach: 'AMA · Talk · Stream',
      description:
        'Video-based social platform for content creation, live streaming, AMAs, and audience interaction — GraphQL and Firebase for real-time engagement.',
      tags: ['GraphQL', 'Firebase', 'Live streaming'],
    },
    {
      id: 'pgstore',
      name: 'PG Store',
      icon: '🛒',
      group: 'freelance',
      company: 'Freelance',
      badge: 'Flutter',
      reach: 'Live on Play Store',
      description: 'Cross-platform shopping app — product catalogue, cart, order tracking and payment-gateway checkout; profiled with Flutter DevTools and shipped through Google Play.',
      tags: ['Flutter', 'BLoC', 'Provider', 'Payments'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/apps/details?id=com.pgstore.com' },
    },
    {
      id: 'nrfs',
      name: 'NRFS',
      icon: '📱',
      group: 'freelance',
      company: 'Freelance',
      badge: 'Kotlin',
      reach: 'Live on Play Store',
      description: 'Native Android app delivered as an independent engagement — Kotlin, clean architecture, REST integration, published and maintained.',
      tags: ['Kotlin', 'REST', 'Clean Arch'],
      link: { label: 'Play Store', href: 'https://play.google.com/store/apps/details?id=com.nrfs' },
    },
    {
      id: 'apnavan',
      name: 'Apnavan Driver',
      icon: '🚗',
      group: 'freelance',
      company: 'Freelance',
      badge: 'On-demand',
      reach: 'On-demand logistics',
      description: 'Driver app with real-time ride tracking, earnings dashboard, and live trip management — delivered complete, from requirements to release.',
      tags: ['Maps API', 'Real-time', 'Firebase'],
    },
  ],

  skills: [
    { title: 'Languages', skills: ['Kotlin', 'Java', 'Dart', 'JavaScript'] },
    { title: 'Android', skills: ['Jetpack Compose', 'Coroutines', 'Room', 'WorkManager', 'Media3/ExoPlayer', 'BLE/GATT'] },
    { title: 'Flutter', skills: ['Riverpod', 'BLoC', 'Dio/Retrofit', 'Freezed', 'go_router'] },
    { title: 'Architecture', skills: ['Clean Architecture', 'MVVM', 'MVI', 'Multi-module', 'Offline-first'] },
    { title: 'Payments & fintech', skills: ['Payment gateways', 'SIP/STP/SWP', 'KYC storage'] },
    { title: 'Backend & cloud', skills: ['Firebase', 'AWS Kinesis', 'Node.js', 'GraphQL', 'Docker'] },
    { title: 'Quality & CI/CD', skills: ['JUnit', 'Espresso', 'SonarQube', 'GitHub Actions', 'Fastlane'] },
    { title: 'Domain', skills: ['ELD / FMCSA', 'ADAS', 'TalkBack a11y'] },
  ],

  about: {
    tagline: 'Precision, at scale.',
    paragraphs: [
      "I'm a mobile engineer who builds systems that demand precision — today a Flutter mutual-fund app with its own payment gateway at Calathea Finserv; before that, real-time BLE pipelines and FMCSA-compliant apps used daily by US trucking fleets.",
      'My engineering philosophy centres on clean architecture, measurable performance, and long-term maintainability. I own the full lifecycle — system design, API collaboration, Play Store deployment, and production monitoring.',
      'Beyond code, I enjoy mentoring developers, introducing structured Agile practices, and translating complex requirements into practical, scalable solutions.',
    ],
    strengths: [
      { title: 'Fintech & real-time systems', body: 'Payment and investment order flows, BLE device connectivity, live ADAS streams.' },
      { title: 'Architecture & scale', body: 'MVVM, Clean Architecture, modularisation across teams.' },
      { title: 'Performance engineering', body: '40% load-time reduction, crash elimination, memory optimisation.' },
      { title: 'Leadership & mentoring', body: 'Team management, Agile introduction, client communication.' },
    ],
    credentials: [
      { title: 'Bachelor of Computer Applications', issuer: 'Indira Gandhi Open University', status: 'Pursuing · exp. 2028' },
      { title: 'Higher Secondary', issuer: 'Mulajore Sitanath Pathsala', status: 'Completed' },
      {
        title: 'Store Listing Certificate',
        issuer: 'Google Play Academy',
        status: 'Certified',
        href: 'https://www.credential.net/ff9a4272-61c7-4290-8642-72382f1aca1c#acc.DbnQ0E1a',
      },
      {
        title: 'Advanced Android Bootcamp 2024',
        issuer: 'Udemy',
        status: 'Certified',
        href: 'https://www.udemy.com/certificate/UC-18c18c38-5c2e-4c9b-affe-2279071258e1/',
      },
      {
        title: 'MERN Full Stack Development',
        issuer: 'Udemy',
        status: 'Certified',
        href: 'https://www.udemy.com/certificate/UC-bc1f9a9d-ee78-4209-8d55-ce7dfd63d105/',
      },
    ],
    hobbyIntro:
      "When I'm not writing Kotlin, I'm out on my bike exploring India — from the Himalayas to the coast — on Shy Subho Vlogs.",
    channel: { label: 'Shy Subho Vlogs', href: 'https://www.youtube.com/@ShySubhoVlogs' },
    videos: [
      { id: '0r9VabDbFcA', title: "Gurudongmar Lake — North Sikkim's worst off-road, Ep. 04", place: 'North Sikkim' },
      { id: '4BABJqHUoOg', title: 'New Xpulse 200 4V, finally modified', place: 'Bike mods' },
      { id: 'uv6KWXEN8Mw', title: '10-hour bike ride: Kolkata to Puri, Ep. 1', place: 'Odisha' },
    ],
  },
};
