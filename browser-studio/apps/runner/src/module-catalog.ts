/** The local helper installs only these source snapshots into isolated environments. */
export const modules: Record<string, { repo: string; commit: string; python: string }> = {
  turbo: {
    repo: 'harry0703/MoneyPrinterTurbo', commit: 'f7045ec6bbfebfcc670db2033c3ba238d96e1f58', python: '3.11',
  },
  shorts: {
    repo: 'Anil-matcha/AI-Youtube-Shorts-Generator', commit: 'c37c47be524451ce0cb961dcf6d607f15ccf89ff', python: '3.11',
  },
  chatterbox: {
    repo: 'resemble-ai/chatterbox', commit: 'cc812d31d4a9b05452a1b906b086f5417a4cbd4a', python: '3.11',
  },
  masis: {
    repo: 'masis-ai/masis-dub', commit: 'c344fc010af74e67926d1fb3bf396612f6925e9f', python: '3.11',
  },
  musetalk: {
    repo: 'TMElyralab/MuseTalk', commit: '69963839c0cdb66f63a6530c98a329dc3015138b', python: '3.10',
  },
};
