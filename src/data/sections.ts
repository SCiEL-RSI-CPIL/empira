export interface Section {
  id: string;
  title: string;
  short: string;
}

export const SECTIONS: Section[] = [
  { id: "origins", title: "Where the problems come from", short: "Where problems come from" },
  { id: "problems", title: "Problems with a published result", short: "Problems" },
  { id: "join", title: "Take part", short: "Take part" },
  { id: "board", title: "Who moves the frontier", short: "Frontier" },
];

export const sectionNumber = (id: string) => String(SECTIONS.findIndex((s) => s.id === id) + 1).padStart(2, "0");
