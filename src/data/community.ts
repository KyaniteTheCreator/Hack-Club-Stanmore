import mascotAsset from "../../assets/Logo with Mascot with invis bg.png";
import shortLogoAsset from "../../assets/Short Logo With Invis Bg.png";

export const mascotImage = mascotAsset;
export const shortLogoImage = shortLogoAsset;

export function createSlug(title: string): string {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export const scheduleEntries = [
  {
    month: "SEP",
    date: "15 Sep",
    title: "Build Night",
    description: "Pitch ideas, pair up, and ship a tiny project from scratch.",
    status: "completed",
  },
  {
    month: "OCT",
    date: "06 Oct",
    title: "Web Design Sprint",
    description:
      "Turn an original concept into a responsive, accessible website.",
    status: "completed",
  },
  {
    month: "NOV",
    date: "10 Nov",
    title: "Game Jam",
    description: "Make a playable game with a team in one fast-paced evening.",
    status: "completed",
  },
  {
    month: "DEC",
    date: "08 Dec",
    title: "Hardware Lab",
    description:
      "Experiment with physical computing and build something interactive.",
    status: "upcoming",
  },
  {
    month: "JAN",
    date: "12 Jan",
    title: "Demo Day",
    description:
      "Present the term’s work to the club, school, and invited guests.",
    status: "upcoming",
  },
];

export const featuredProjects = [
  {
    title: "Orbit",
    creator: "Ayaan & Mia",
    category: "Web",
    image:
      "https://images.unsplash.com/photo-1462331940025-496dfbfc7564?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Neon Circuit",
    creator: "Sam R.",
    category: "Hardware",
    image:
      "https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=85",
  },
  {
    title: "Field Notes",
    creator: "Noor H.",
    category: "Apps",
    image:
      "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=900&q=85",
  },
];
