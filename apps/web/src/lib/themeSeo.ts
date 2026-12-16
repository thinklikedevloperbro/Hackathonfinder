/**
 * Search wording for theme pages whose students use a different word than the theme's
 * name: "CTF competition" for Cybersecurity, "makeathon" or "hardware hackathon" for IoT,
 * "GenAI hackathon" for AI / ML. Title, extra keywords and one FAQ that answers the term.
 * `{year}` is filled per request (lib/seo.tsx).
 */
export interface ThemeSeo {
  title: string;
  heroTitle?: string;
  keywords: string[];
  faq: { q: string; a: string };
}

export const THEME_SEO: Record<string, ThemeSeo> = {
  'ai-ml': {
    title: 'AI & GenAI Hackathons {year}: ML, Agents & LLMs',
    heroTitle: 'AI & GenAI',
    keywords: ['ai hackathon {year}', 'ai hackathons in india', 'genai hackathon', 'generative ai hackathon', 'ai agents hackathon', 'machine learning hackathon', 'llm hackathon'],
    faq: {
      q: 'What is a GenAI hackathon?',
      a: 'A GenAI (generative AI) hackathon asks teams to build with large language models, image or speech models: chatbots, AI agents, copilots for a specific job, or tools that summarise, search or generate content. Most allow any model provider, and judges look for a real use case and a working demo rather than a thin wrapper around a chat API.',
    },
  },
  cybersecurity: {
    title: 'Cybersecurity Hackathons & CTF Competitions {year}',
    heroTitle: 'Cybersecurity & CTF',
    keywords: ['ctf competition', 'ctf competitions in india', 'capture the flag competition', 'cybersecurity competitions', 'ethical hacking competition', 'cybersecurity hackathon {year}'],
    faq: {
      q: 'What is a CTF competition?',
      a: 'A CTF (capture the flag) is a security contest where teams solve challenges, such as web exploitation, cryptography, reverse engineering and forensics, to find hidden strings called flags. Jeopardy-style CTFs give points per solved challenge; attack-defence CTFs have teams protect their own servers while attacking others. Many college CTFs are beginner friendly and run online.',
    },
  },
  iot: {
    title: 'Hardware & IoT Hackathons, Makeathons {year}',
    heroTitle: 'Hardware & IoT',
    keywords: ['hardware hackathon', 'makeathon', 'iot hackathon', 'robotics hackathon', 'embedded systems hackathon', 'hardware hackathon {year}'],
    faq: {
      q: 'What is a makeathon or hardware hackathon?',
      a: 'A makeathon is a hackathon where teams build a physical prototype, using microcontrollers such as Arduino or ESP32, sensors, motors or a Raspberry Pi, instead of software alone. Most are in person because of the hardware, and organisers often provide kits or a components desk. Check the listing for what is supplied and what you need to bring.',
    },
  },
  web3: {
    title: 'Web3 & Blockchain Hackathons {year}',
    heroTitle: 'Web3 & Blockchain',
    keywords: ['blockchain hackathon', 'web3 hackathon {year}', 'crypto hackathon', 'smart contract hackathon'],
    faq: {
      q: 'Do I need blockchain experience for a Web3 hackathon?',
      a: 'No. Many Web3 hackathons run workshops on the first day and sponsors share starter kits for their chain. Knowing JavaScript or TypeScript is enough to build a frontend that talks to a smart contract, and one teammate can focus on the contract itself.',
    },
  },
};
