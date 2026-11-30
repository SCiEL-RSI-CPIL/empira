export interface Author {
  name: string;
  href?: string;
}

export const AUTHORS: Author[] = [];

export const SITE = {
  title: "Let Them Predict Novel Facts: An Independent Arena for Self-Improving AI on the Stream of Science",
  shortTitle: "Empira",
  date: "Paper in preparation",
  description:
    "Empira judges self-improving AI only on problems that appear after it changes: it mines the scientific literature into executable tasks and replays every dated version of a system on later problems, from a common starting model.",
  url: "https://sciel-rsi-cpil.github.io/empira/",
  repo: "https://github.com/SCiEL-RSI-CPIL/empira-rsi-arena",
  dataset: "https://huggingface.co/datasets/autoresearchTasksSciel/autoresearch-tasks",
};

export const BIBTEX_AUTHORS = "{CPIL Research Group, MBZUAI}";
