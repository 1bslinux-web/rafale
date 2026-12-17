// words.ts — an endless supply of words from a list: a shuffled bag, so every word comes up
// before any repeats, and never the same word twice in a row.
export function createWordPicker(words: readonly string[], random: () => number = Math.random): () => string {
  const pool = words.filter((w) => w.length > 0 && !/\s/.test(w));
  let bag: string[] = [];
  let last = '';
  return () => {
    if (pool.length === 0) return '';
    if (bag.length === 0) {
      bag = [...pool];
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(random() * (i + 1));
        [bag[i], bag[j]] = [bag[j]!, bag[i]!];
      }
      if (bag.length > 1 && bag[bag.length - 1] === last) [bag[0], bag[bag.length - 1]] = [bag[bag.length - 1]!, bag[0]!];
    }
    last = bag.pop()!;
    return last;
  };
}
