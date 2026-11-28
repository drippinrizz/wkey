/** License copy shared by /licensing and the product page summary. Plain English, not legal advice. */

export interface LicenseSummary {
  name: string;
  oneLiner: string;
  can: string[];
  cannot: string[];
}

export const LICENSE_SUMMARY: Record<'standard' | 'extended', LicenseSummary> = {
  standard: {
    name: 'Standard license',
    oneLiner: 'For your own channels and content — including monetized streams and videos. Use it on as many of your own projects as you like.',
    can: ['Use on your own channels, monetized included', 'Unlimited projects, no expiry', 'Modify anything you like'],
    cannot: ['Resell or share the template or source files', 'Use it for clients', 'Register it as your trademark'],
  },
  extended: {
    name: 'Extended license',
    oneLiner: 'Everything in Standard, plus client work: make designs with it for other creators or businesses.',
    can: ['Everything in Standard', 'Deliver finished designs to clients', 'Use in paid design work'],
    cannot: ['Resell or share the template or source files', 'Offer it as a template to others', 'Register it as your trademark'],
  },
};

export const LICENSE_UPDATED = '2026-11-28';

export interface LicenseSection {
  id: string;
  title: string;
  intro?: string;
  can?: string[];
  cannot?: string[];
  body?: string[];
}

export const LICENSE_SECTIONS: LicenseSection[] = [
  {
    id: 'standard',
    title: 'Standard license',
    intro:
      'Every paid product comes with the Standard license unless its page says Extended. It is a personal, non-transferable license for you (or your channel’s team) to use the product in your own content.',
    can: [
      'Use it on your own Twitch, Kick, YouTube, TikTok and other channels and socials — including monetized streams, videos, sponsored content and merch promotion for your own channel.',
      'Use it in as many of your own projects as you like, for as long as you like. No per-view or per-video limits.',
      'Modify it freely: change text, colors, fonts, layout and images, combine it with other assets.',
      'Keep using what you made if you stop streaming or close your account — exports you downloaded stay yours to use.',
    ],
    cannot: [
      'Resell, give away, sublicense or redistribute the templates, project files or source files as-is or lightly modified (for example, uploading them to another marketplace or a shared drive).',
      'Use the design as a trademark or logo you claim exclusive rights to. Templates are sold to many creators; if you need an exclusive mark, commission an original design.',
      'Share your WKeyClub account or your downloads so others can use products they haven’t bought.',
      'Use it to make designs for clients or other people’s channels — that needs the Extended license.',
    ],
  },
  {
    id: 'extended',
    title: 'Extended license',
    intro: 'The Extended license includes everything in Standard and adds client work.',
    can: [
      'Make finished designs with the product for clients, other creators, teams or businesses, and charge for that work.',
      'Deliver finished exports (PNG, JPG, PDF, video) and hosted browser-source links to your clients.',
    ],
    cannot: [
      'Hand over the editable template or source files themselves, or let clients re-use them for further designs.',
      'Sell the product as a template, preset or “pack” in any marketplace.',
    ],
  },
  {
    id: 'free',
    title: 'Free templates',
    body: [
      'Free templates and free products are covered by the Standard license at no cost: use them on your own channels, monetized included, with no attribution required.',
      'The same limits apply — no reselling or redistributing the templates themselves.',
    ],
  },
  {
    id: 'fonts',
    title: 'Fonts',
    body: [
      'Every font used in WKeyClub templates is licensed under the SIL Open Font License 1.1. OFL fonts are free to use in your designs, including commercially, and the license texts are published with our font files.',
      'Exports embed the rendered type, so you never need to install anything. If you want to use a font outside WKeyClub, you can download it from its original publisher under the same license.',
    ],
  },
  {
    id: 'ai',
    title: 'AI-assisted features',
    body: [
      'Some tools offer AI-assisted suggestions, such as thumbnail concepts. Suggestions are text ideas you choose to use; you are responsible for making sure the final design — including any images you upload — doesn’t infringe someone else’s rights.',
      'Designs you make with AI-assisted features are covered by the same license as the template you used.',
    ],
  },
  {
    id: 'uploads',
    title: 'Your uploads',
    body: [
      'You keep all rights to images and logos you upload. You give us permission only to store and process them to render your projects and exports.',
      'Only upload content you have the right to use — your own photos, gameplay you’re allowed to show, logos of brands you work with.',
    ],
  },
  {
    id: 'refunds',
    title: 'Refunds',
    body: [
      'Because digital products can be downloaded instantly, sales are generally final. Every product can be previewed and customized for free before you buy, so you know exactly what you’re getting.',
      'If a file is faulty, won’t open or doesn’t match its description, contact us within 14 days of purchase. We’ll fix it, replace it, or refund you. Your statutory rights as a consumer are not affected.',
    ],
  },
];
