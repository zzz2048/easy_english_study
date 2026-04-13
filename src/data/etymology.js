export const rootDb = {
  "lead": {
    meaning: "引导 (to guide)",
    words: ["leader", "leadership", "mislead", "leading", "plead", "pleader"]
  },
  "spect": {
    meaning: "看 (to look)",
    words: ["inspect", "spectator", "perspective", "respect", "retrospect", "aspect"]
  },
  "port": {
    meaning: "拿，运 (to carry)",
    words: ["import", "export", "report", "transport", "portable", "support"]
  },
  "struct": {
    meaning: "建立 (to build)",
    words: ["structure", "construct", "destruct", "instruct", "obstruct"]
  },
  "vis": {
    meaning: "看见 (to see)",
    words: ["visible", "vision", "visit", "revise", "supervise", "visual"]
  },
  "dict": {
    meaning: "说 (to say)",
    words: ["dictate", "predict", "contradict", "verdict", "indicate"]
  }
};

export const findRootByWord = (word) => {
  if (!word) return null;
  const query = word.toLowerCase();
  for (let root in rootDb) {
    if (query.includes(root)) {
      return { root, ...rootDb[root] };
    }
  }
  return null;
};