/**
 * Editorial copy for the brand sections. Kept short on purpose.
 * Facts: the studio has more than twenty years of interior design experience.
 * Nothing else here should be read as a factual claim.
 */

export const openingCopy = {
  statement: "Interiors shaped by twenty years of practice.",
  primaryCta: { label: "View selected work", href: "#work" as const },
};

export const studioCopy = {
  statement: "Rooms that feel right the moment you walk in.",
  paragraphs: [
    "El Conceptz is an interior design practice with more than twenty years of experience across villas, apartments and renovations. The work runs from the first plan to the final fitting: layouts, joinery drawings, lighting, materials and the site supervision that holds it all together.",
    "Every project starts with how a family actually lives. The result should look considered and feel effortless.",
  ],
  experience: {
    figure: "20",
    unit: "years",
    line: "of designing and building interiors",
  },
};

/** The 15-second reel, rendered from showreel/reel.html into public/showreel/. */
export const showreelCopy = {
  heading: "Showreel",
  intro: "Fifteen seconds, from a room that feels wrong to one that feels right.",
  description:
    "The reel strikes out the words rooms that feel wrong, counts twenty years of designing and building interiors, steps through the Teak and Grey Stone Villa room by room and runs down the services index. It then drags a before and after of an apartment kitchen until the sentence reads rooms that feel right, and closes on the El Conceptz mark with the way to start a project.",
  video: {
    src: "/showreel/el-conceptz-showreel.mp4",
    poster: "/showreel/el-conceptz-showreel-poster.jpg",
    label: "El Conceptz showreel",
  },
  play: "Play the showreel",
  pause: "Pause the showreel",
  soundOn: "Play with sound",
  soundOff: "Mute",
};

/** The 20-second drawing reel, rendered from showreel/plan-view.html into public/showreel/. */
export const planViewCopy = {
  heading: "From the first sketch",
  intro:
    "Twenty seconds at the drawing board: a courtyard house is sketched, planned, measured and raised, until its plan becomes the El Conceptz mark.",
  description:
    "A pen letters the words from the first sketch on pencil guides. The letters of first become the bubbles of a first sketch, living, dining, kitchen, bedroom and a courtyard, which square up into a plan with walls, doors and furniture. The plan is dimensioned and a cursor drags the kitchen wall flush with the courtyard. The plan rises into a model with a jali screen, a skylight and a swing, then swings back down and is coloured teal and grey: the plan is the El Conceptz mark. The wordmark is drawn beside it with the line to the last fitting.",
  video: {
    src: "/showreel/el-conceptz-plan-view.mp4",
    poster: "/showreel/el-conceptz-plan-view-poster.jpg",
    label: "El Conceptz drawing reel",
  },
  play: "Play the drawing reel",
  pause: "Pause the drawing reel",
  soundOn: "Play with sound",
  soundOff: "Mute",
};

export const workCopy = {
  heading: "Selected work",
  intro: "Homes photographed as they were handed over, without staging.",
  viewProject: "View photographs",
};

export const storyCopy = {
  heading: "One project, room by room",
};

export const transformationCopy = {
  heading: "Before and after",
  intro: "Drag the divider to compare the same viewpoint before work began and after handover.",
  beforeLabel: "Before",
  afterLabel: "After",
  hint: "Drag or use the arrow keys",
};

export const galleryCopy = {
  heading: "Gallery",
  intro: "Details from across the projects. Select a photograph to view it larger.",
};

export const servicesCopy = {
  heading: "What we do",
  intro: "One studio from the first sketch to the last fitting.",
};

export const philosophyCopy = {
  statement:
    "A room should hold light well, wear well, and ask nothing of the people who live in it.",
  support:
    "We design for the long view: materials that age gracefully, storage that disappears, and lighting that changes with the day.",
};
