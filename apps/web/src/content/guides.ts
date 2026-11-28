/**
 * Install guides (/guides/*). Each guide is a HowTo: numbered steps with an optional
 * settings list, plus short tips. Keep steps accurate to current OBS / Streamlabs / Twitch UIs
 * and avoid version-specific claims we can't keep true.
 */
export interface GuideStep {
  name: string;
  text: string;
  /** settings or sub-points shown as a list under the step */
  settings?: { label: string; value: string }[];
}

export interface Guide {
  slug: string;
  title: string;
  metaTitle: string;
  description: string;
  /** app the guide is for */
  app: string;
  minutes: number;
  updated: string;
  tools: string[];
  intro: string;
  needs: string[];
  steps: GuideStep[];
  tips: { title: string; body: string }[];
  related: string[];
  toolSlugs: string[];
}

const UPDATED = '2026-11-28';

export const GUIDES: Guide[] = [
  {
    slug: 'obs-browser-source',
    title: 'Add a WKeyClub URL as an OBS Browser source',
    metaTitle: 'How to add a browser source in OBS for widgets, overlays and countdowns',
    description: 'Paste a hosted WKeyClub overlay, stream screen or widget into OBS Studio as a Browser source, with the right size, frame rate and refresh settings.',
    app: 'OBS Studio',
    minutes: 3,
    updated: UPDATED,
    tools: ['OBS Studio', 'A WKeyClub browser-source URL'],
    intro:
      'Hosted sources are the live version of your design: countdowns tick, goal bars move and edits you make in WKeyClub reach your stream without re-importing files. OBS shows them with its built-in Browser source.',
    needs: ['OBS Studio installed', 'A source URL copied from WKeyClub (Studio → Get OBS URL, or the widget builder)'],
    steps: [
      { name: 'Copy your source URL', text: 'In WKeyClub, open the overlay, screen or widget and click “Get OBS URL”. Note the width and height shown next to it.' },
      {
        name: 'Add a Browser source',
        text: 'In OBS, select the scene, then in the Sources dock click “+” and choose “Browser”. Pick “Create new”, give it a clear name like “WKC Countdown” and click OK.',
      },
      {
        name: 'Fill in the properties',
        text: 'Paste the URL and set the size so the source renders at its native resolution.',
        settings: [
          { label: 'URL', value: 'your WKeyClub source URL' },
          { label: 'Width / Height', value: '1920 × 1080 for overlays and screens; the size shown in WKeyClub for widgets' },
          { label: 'Use custom frame rate', value: 'On, 30 FPS' },
          { label: 'Custom CSS', value: 'Leave the OBS default or clear it. WKeyClub sources set their own transparent background' },
          { label: 'Shutdown source when not visible', value: 'On (saves CPU when the scene is hidden)' },
          { label: 'Refresh browser when scene becomes active', value: 'On for stream screens, so entrance animations replay' },
        ],
      },
      {
        name: 'Position it',
        text: 'Click OK. For full-screen sources, right-click the source → Transform → Fit to screen. Drag it above your game and camera in the Sources list so it draws on top.',
      },
      {
        name: 'Refresh after big changes',
        text: 'Small edits appear automatically within a few seconds. If you change the source size or swap the template, open the source properties and click “Refresh cache of current page”.',
      },
    ],
    tips: [
      {
        title: 'Rotate a leaked URL',
        body: 'Anyone with the URL can view the source but can’t edit it. If it leaks, click “Rotate URL” in WKeyClub. The old link stops working straight away. Then paste the new URL into the same Browser source.',
      },
      {
        title: 'Blurry text?',
        body: 'The width and height in OBS must match the source’s native size. Scaling a 800×200 widget up to 1600×400 in the canvas is fine; setting the Browser source itself to the wrong size is not.',
      },
      { title: 'Nothing shows', body: 'Check the source is enabled in WKeyClub, that the URL was pasted without a trailing space, and that the Browser source sits above other sources in the list.' },
    ],
    related: ['obs-widgets', 'obs-overlay', 'streamlabs'],
    toolSlugs: ['widgets', 'overlay-builder', 'stream-screens'],
  },
  {
    slug: 'obs-overlay',
    title: 'Add a transparent overlay and webcam frame in OBS',
    metaTitle: 'How to add a stream overlay in OBS with a transparent PNG and webcam frame',
    description: 'Add a transparent PNG overlay as an OBS Image source, layer your webcam under the frame and line everything up in a couple of minutes.',
    app: 'OBS Studio',
    minutes: 4,
    updated: UPDATED,
    tools: ['OBS Studio', 'Transparent overlay PNG from WKeyClub'],
    intro: 'A static overlay is just a transparent PNG on top of your scene. The only things to get right are the layer order (overlay above camera and game) and fitting your camera into the frame.',
    needs: ['Your overlay exported as a transparent PNG (1920×1080)', 'Your webcam added as a Video Capture Device'],
    steps: [
      { name: 'Add the overlay as an Image source', text: 'In the Sources dock click “+” → “Image” → “Create new”, name it “Overlay”, then browse to your exported PNG and click OK.' },
      { name: 'Fit it to the canvas', text: 'Right-click the Overlay source → Transform → Fit to screen (Ctrl/Cmd + F). A 1920×1080 overlay on a 1920×1080 canvas lines up pixel for pixel.' },
      { name: 'Order the layers', text: 'In the Sources list, the top item draws on top. Order them: Overlay, then Webcam, then Game Capture (or Display Capture) at the bottom.' },
      {
        name: 'Fit your camera into the frame',
        text: 'Select the webcam source and drag its corners until it fills the frame’s camera hole. Hold Alt (Option on Mac) while dragging an edge to crop instead of squash.',
      },
      {
        name: 'Shape the camera (optional)',
        text: 'For rounded or angled frames, right-click the webcam → Filters → “+” → “Image Mask/Blend” with a mask PNG in the frame’s shape (white shows, black hides), or use Crop/Pad for a simple rectangular crop.',
      },
      { name: 'Lock it', text: 'Click the lock icon next to the Overlay and Webcam sources so a stray click can’t move them mid-stream.' },
    ],
    tips: [
      { title: 'Webcam frame only?', body: 'Webcam frames export at the frame’s own size. Add it as an Image source, place it over the camera, then right-click both → Group so they move together.' },
      { title: 'Want live parts?', body: 'If your overlay has a clock or rotating socials, use the hosted URL as a Browser source instead. The browser source guide shows how.' },
    ],
    related: ['obs-browser-source', 'obs-stream-screens', 'kick-setup'],
    toolSlugs: ['overlay-builder'],
  },
  {
    slug: 'obs-stream-screens',
    title: 'Set up Starting Soon, BRB and Ending scenes in OBS',
    metaTitle: 'How to set up Starting Soon, BRB and ending screens in OBS with scenes and transitions',
    description: 'Create one OBS scene per stream screen, add your WKeyClub screens, and switch between them cleanly with transitions, stingers and hotkeys.',
    app: 'OBS Studio',
    minutes: 6,
    updated: UPDATED,
    tools: ['OBS Studio', 'Stream screens from WKeyClub (PNG or browser-source URL)'],
    intro: 'Stream screens work best as their own scenes. Switching scenes changes everything at once, so you aren’t hunting for the eye icon on a single source while chat watches.',
    needs: ['Your screens exported as PNGs, or their hosted URLs for live countdowns'],
    steps: [
      { name: 'Create a scene per screen', text: 'In the Scenes dock click “+” and add “Starting Soon”, “BRB”, “Ending” and any others you use (Intermission, Just Chatting, Offline).' },
      { name: 'Add the screen', text: 'Select a scene, then add an Image source with that screen’s PNG, or a Browser source with its URL (1920×1080) if it has a live countdown. Fit it to screen.' },
      {
        name: 'Add audio and extras',
        text: 'Add your music source or a Media Source with a looping track, and your Mic/Aux if you talk over the screen. Keep the chat box or alerts if you want them visible.',
      },
      { name: 'Pick a transition', text: 'In the Scene Transitions dock choose “Fade” with a duration around 300–500 ms. It works for every scene and never looks broken.' },
      {
        name: 'Add a stinger (optional)',
        text: 'Click “+” in Scene Transitions → “Stinger”, choose a video file (WebM with transparency or MP4), and set the Transition Point to the moment the stinger fully covers the screen, in milliseconds.',
      },
      { name: 'Set hotkeys', text: 'Go to Settings → Hotkeys and assign “Switch to scene” keys for each screen, so you can go to BRB without alt-tabbing.' },
    ],
    tips: [
      { title: 'Use Studio Mode', body: 'Turn on Studio Mode to preview the next scene before you send it live. It’s useful when you want to check a countdown first.' },
      {
        title: 'Countdowns that survive',
        body: 'Set your Starting Soon countdown to a target time, not a duration. A target time always shows the right remaining time, even after OBS reloads the source.',
      },
      { title: 'Keep the set consistent', body: 'Generate all screens from the same template in WKeyClub so headlines change but frame, fonts and colors stay put.' },
    ],
    related: ['obs-browser-source', 'obs-overlay', 'streamlabs'],
    toolSlugs: ['stream-screens'],
  },
  {
    slug: 'obs-widgets',
    title: 'Add countdowns, goal bars and tickers to OBS',
    metaTitle: 'How to add a countdown timer, goal bar or ticker widget to OBS',
    description: 'Add WKeyClub widgets to OBS as Browser sources: countdown timers, stream goal bars, tickers, social rotators, session timers and clocks.',
    app: 'OBS Studio',
    minutes: 3,
    updated: UPDATED,
    tools: ['OBS Studio', 'A WKeyClub widget URL'],
    intro: 'Every WKeyClub widget is a small transparent web page. Add it once as a Browser source, then change its settings in WKeyClub and the widget on stream updates by itself.',
    needs: ['A widget created in WKeyClub (Studio → Widgets)'],
    steps: [
      { name: 'Create the widget', text: 'In WKeyClub open Studio → Widgets, pick a type (countdown, goal bar, ticker, rotator, session timer or clock), style it and save.' },
      { name: 'Copy the URL and size', text: 'Click “Get OBS URL”. Note the width and height shown next to it, for example 800 × 200 for a countdown.' },
      {
        name: 'Add it to OBS',
        text: 'In OBS, Sources → “+” → “Browser” → Create new. Paste the URL and use the widget’s size.',
        settings: [
          { label: 'Width / Height', value: 'the size shown in WKeyClub' },
          { label: 'Use custom frame rate', value: 'On, 30 FPS' },
          { label: 'Shutdown source when not visible', value: 'Off for countdowns and session timers you switch between scenes; On otherwise' },
        ],
      },
      { name: 'Place it', text: 'Drag the widget where you want it. Scale it with the corner handles; it stays sharp because it is drawn live.' },
      { name: 'Update it live', text: 'Change the goal value, countdown target or ticker messages in WKeyClub. The widget picks up the change within a few seconds without a refresh.' },
    ],
    tips: [
      { title: 'Same widget, many scenes', body: 'Add the widget to one scene, then right-click → Copy and in other scenes Paste (Reference). All copies stay in sync.' },
      { title: 'Goal updates from your phone', body: 'Open the widget in WKeyClub on your phone during the stream and change the current value. You don’t need to touch OBS.' },
    ],
    related: ['obs-browser-source', 'streamlabs', 'obs-stream-screens'],
    toolSlugs: ['widgets'],
  },
  {
    slug: 'streamlabs',
    title: 'Use WKeyClub overlays, screens and widgets in Streamlabs Desktop',
    metaTitle: 'How to add overlays and browser source widgets in Streamlabs Desktop',
    description: 'The Streamlabs Desktop equivalents for WKeyClub overlays (Image source), live widgets and screens (Browser Source), scenes and stinger transitions.',
    app: 'Streamlabs Desktop',
    minutes: 4,
    updated: UPDATED,
    tools: ['Streamlabs Desktop', 'WKeyClub exports or source URLs'],
    intro: 'Streamlabs Desktop is built on OBS, so everything works the same way. Only the menu names are different.',
    needs: ['Streamlabs Desktop installed', 'Your WKeyClub PNGs or source URLs'],
    steps: [
      { name: 'Add a static overlay', text: 'In the Editor, click “+” above Sources, choose “Image”, add a new source, and browse to your transparent PNG.' },
      {
        name: 'Add a live widget or screen',
        text: 'Click “+” above Sources and choose “Browser Source”. Paste your WKeyClub URL.',
        settings: [
          { label: 'Width / Height', value: '1920 × 1080 for overlays and screens; the widget’s size for widgets' },
          { label: 'Custom CSS', value: 'Leave as is or clear it' },
          { label: 'Shutdown source when not visible', value: 'On, except for widgets you share across scenes' },
          { label: 'Refresh browser when scene becomes active', value: 'On for stream screens' },
        ],
      },
      { name: 'Order your layers', text: 'In the Sources list the top item draws on top. Keep the overlay above your webcam and game capture.' },
      { name: 'One scene per screen', text: 'Click “+” above Scenes to create Starting Soon, BRB and Ending scenes, and add each screen to its own scene.' },
      { name: 'Transitions', text: 'Click the gear next to Scenes → Transitions. Use a Fade, or add a Stinger with your video file and transition point.' },
    ],
    tips: [
      { title: 'Using Streamlabs widgets too?', body: 'You can mix them. Keep WKeyClub widgets for design-matched countdowns and goals, and Streamlabs for alerts tied to its own integrations.' },
    ],
    related: ['obs-browser-source', 'obs-overlay', 'obs-stream-screens'],
    toolSlugs: ['overlay-builder', 'widgets', 'stream-screens'],
  },
  {
    slug: 'twitch-panels',
    title: 'Upload panels to your Twitch channel',
    metaTitle: 'How to add panels to the About section of your Twitch channel',
    description: 'Add WKeyClub Twitch panels to the About section of your channel: upload images, add links and order them.',
    app: 'Twitch',
    minutes: 4,
    updated: UPDATED,
    tools: ['A web browser', 'Panel PNGs from WKeyClub'],
    intro: 'Panels are the image blocks under your stream: About, Schedule, Rules, Discord. They are edited from your channel page, not from OBS.',
    needs: ['Your panels exported as PNGs (WKeyClub exports them at 640 px wide; Twitch shows them at 320 px)'],
    steps: [
      { name: 'Open your channel’s About section', text: 'Sign in to Twitch, open your own channel page and click “About”.' },
      { name: 'Turn on Edit Panels', text: 'Switch on the “Edit Panels” toggle below your channel. An empty panel with a “+” appears.' },
      { name: 'Add an image panel', text: 'Click “+”, choose to add a text or image panel, and upload a panel PNG under “Add Image”.' },
      { name: 'Add the link and description', text: 'Paste a URL into “Image Links To” (your Discord invite, store or schedule) and add optional description text below the image.' },
      { name: 'Submit and repeat', text: 'Click Submit, then add the rest of your panels. Order them in the sequence you want viewers to read them.' },
      { name: 'Turn editing off', text: 'Switch “Edit Panels” off to see your channel as viewers do.' },
    ],
    tips: [
      { title: 'Keep titles in the image', body: 'Leave the panel title field empty when the PNG already shows the title. Otherwise Twitch shows it twice.' },
      { title: 'Match your overlay', body: 'Make panels from the same brand vault as your overlay so colors and fonts carry from the stream to the page below it.' },
    ],
    related: ['obs-overlay', 'kick-setup'],
    toolSlugs: ['social-graphics'],
  },
  {
    slug: 'kick-setup',
    title: 'Stream to Kick from OBS with your WKeyClub overlay',
    metaTitle: 'Kick stream setup in OBS with overlays, stream screens and widgets',
    description: 'Point OBS at Kick with your stream URL and key. Your WKeyClub overlays, stream screens and widgets work on Kick exactly as they do on Twitch.',
    app: 'OBS Studio + Kick',
    minutes: 5,
    updated: UPDATED,
    tools: ['OBS Studio', 'A Kick account', 'WKeyClub overlay, screens or widgets'],
    intro: 'Kick takes a standard RTMP stream from OBS, so your overlay is already part of your OBS scenes. Set the stream destination once and everything you built shows up on Kick unchanged.',
    needs: ['A Kick account with streaming enabled', 'Your scenes set up in OBS (see the overlay and stream screens guides)'],
    steps: [
      {
        name: 'Find your stream URL and key',
        text: 'On Kick, open your Creator Dashboard → Settings → Stream URL & Key. Copy the Stream URL and reveal and copy the Stream Key. Never share the key.',
      },
      { name: 'Open OBS stream settings', text: 'In OBS go to Settings → Stream.' },
      { name: 'Set the service', text: 'Choose “Custom…” as the Service (or Kick, if your OBS version lists it). Paste the Stream URL into Server and the key into Stream Key, then Apply.' },
      { name: 'Check output settings', text: 'In Settings → Output and Video, use the resolution, frame rate and bitrate Kick currently recommends for your connection.' },
      { name: 'Go live', text: 'Switch to your Starting Soon scene and click Start Streaming. Your overlay, screens and widgets appear on Kick exactly as in OBS.' },
    ],
    tips: [
      {
        title: 'Streaming to Kick and Twitch?',
        body: 'Your WKeyClub scenes don’t care where the stream goes. Keep one scene collection and change only the stream destination, or use a multistream service.',
      },
      { title: 'Kick chat on screen', body: 'Kick provides a chat popout you can add as a Browser source; place it in the chat zone marked on your WKeyClub overlay.' },
    ],
    related: ['obs-overlay', 'obs-stream-screens', 'obs-browser-source'],
    toolSlugs: ['overlay-builder', 'stream-screens', 'widgets'],
  },
];

export const GUIDE_BY_SLUG = Object.fromEntries(GUIDES.map((g) => [g.slug, g])) as Record<string, Guide>;
