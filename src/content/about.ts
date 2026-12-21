/**
 * About page text. Replace each [bracketed placeholder] with Rami's real story.
 * Any section left completely empty is not shown on the page.
 */
export const ABOUT = {
  founder: {
    name: "Leatrice Naa Kwarley Richardson",
    role: "Founder",
    /** One or two short paragraphs about the founder. */
    bio: [
      "[Placeholder: a short introduction to Leatrice — her background, and what drew her to food, fresh fruit and juice.]",
      "[Placeholder: what she loves about serving customers in Tamale.]",
    ] as string[],
    /** Optional photo: put the file in /public (e.g. public/founder.jpg) and write "/founder.jpg" here. */
    photo: "",
  },
  /** How the business began, a few short paragraphs. */
  story: [
    "[Placeholder: when and where Rami's started — for example the year, and whether it began as a home kitchen, a juice stand or a shop.]",
    "[Placeholder: why it started — the gap you saw in Tamale, and the first products you sold.]",
    "[Placeholder: how Rami's has grown since then, and where it is today.]",
  ] as string[],
  mission: "[Placeholder: our mission — what Rami's does every day for its customers, in one or two sentences.]",
  vision: "[Placeholder: our vision — where Rami's wants to be in the next few years.]",
};
