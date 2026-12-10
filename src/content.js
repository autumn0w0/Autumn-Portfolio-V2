// All portfolio content lives here, so the game and the plain view read from one place.

export const profile = {
  name: 'Akhilesh Damke',
  title: 'AIML Engineer & Researcher',
  tagline: 'Designing and engineering intelligent AI systems that turn data into real-world impact.',
  // The Academy of Knowledge. Each entry can also take `coursework` and `achievements`
  // (lists of short strings), shown in its tome when filled in.
  education: [
    {
      degree: 'MSc Artificial Intelligence and Machine Learning',
      institution: 'University of Birmingham Dubai',
      year: 'In progress',
    },
    {
      degree: 'B.Tech Computer Science and Engineering, Data Science specialization',
      institution: 'D. Y. Patil College of Engineering & Technology, Kolhapur',
      year: '2025',
    },
    { degree: 'HSC', institution: 'Kendriya Vidyalaya (KV), Nagpur', year: '2021' },
    { degree: 'SSC', institution: 'Bharti Krishna Vidhya Vihar, Nagpur', year: '2019' },
  ],
  certifications: [
    {
      title: 'AWS Academy Graduate — Machine Learning Foundations',
      institution: 'Amazon Web Services (AWS)',
      year: '2023',
      link: 'https://www.credly.com/badges/d325a367-bf73-4259-b36d-8697c71c42b4',
    },
    {
      title: 'Google Foundations: Data, Data, Everywhere',
      institution: 'Coursera',
      year: '2023',
      link: 'https://coursera.org/verify/KYSL98NB74FL',
    },
    {
      title: 'AWS Academy Graduate — Data Analytics',
      institution: 'Amazon Web Services (AWS)',
      year: '2023',
      link: 'https://www.credly.com/badges/62d62924-04d1-4183-88b6-10c984de7468/public_url',
    },
    {
      title: 'AWS Academy Graduate — AWS Academy Cloud Foundations',
      institution: 'Amazon Web Services (AWS)',
      year: 'Jun 2023',
      link: 'https://www.credly.com/badges/d6ed2225-537f-452a-82b6-ae48cf8b048e',
    },
    {
      title: 'Python',
      institution: 'Kaggle',
      year: 'Mar 2023',
      link: 'https://www.kaggle.com/learn/certification/akhileshdamke/python',
    },
  ],
  research: [
    {
      title: 'A No-Code, Drag and Drop Platform for Building Customizable Business Chatbots',
      institution: 'D. Y. Patil College of Engineering & Technology, Kolhapur',
      year: '2025',
      link: 'https://ijcrt.org/viewfull.php?&p_id=IJCRT2505387',
    },
  ],
  // Shown at the bonfire. DRAFT: rewrite bio, focus and objectives in your own words.
  bio: [
    'I build AI systems end to end: the models, the data pipelines that feed them and the backends that put them in front of people.',
    'Right now I am studying for an MSc in Artificial Intelligence and Machine Learning at the University of Birmingham Dubai, and on weekends I build AI résumé-matching tools as a freelance AI Engineer at Rizzume, a friend’s startup. Before that I was a Data Engineer at Katalyse AI, did research at IIT Bombay and published a paper on a no-code chatbot builder.',
  ],
  focus: ['LLM systems and RAG', 'AI agents and automation', 'Data engineering for ML', 'Computer vision'],
  objectives: 'To build AI products that hold up in production, and to keep doing research alongside them.',
  quote:
    'An engineer wandering through the unknown, building machines, experimenting with intelligence and creating things that should not exist.',
  interests: ['Music', 'Marvel Rivals', 'Volleyball', 'AI & Human Behavior', 'Beaches', 'Souls-like Games'],
  links: {
    email: 'akhileshdamke7860@gmail.com',
    github: 'https://github.com/autumn0w0',
    linkedin: 'https://www.linkedin.com/in/akhilesh-damke/',
    resume: '/resume.pdf',
  },
  whySnorlax: [
    "Snorlax has been my favorite Pokémon since childhood. There's something about its calm, steady nature that I've always connected with — it stays relaxed, focused, and doesn't overcomplicate things.",
    "I relate to that mindset a lot. I like working at my own pace, staying focused, enjoying simple things like good food and proper rest, and not stressing over noise that doesn't matter. For me, Snorlax is a reminder to stay calm, do the work, and let results speak.",
  ],
};

// The Forge of Creation: each skill area is a piece of gear.
export const skills = [
  {
    key: 'longsword',
    name: 'Gradient Longsword',
    type: 'Longsword',
    domain: 'Machine Learning',
    flavor: 'A balanced blade. It grows keener with every epoch.',
    description:
      'Designing, training, and evaluating machine learning models to solve real-world problems with a strong focus on performance, robustness, and deployment readiness.',
    tools: ['Scikit-learn', 'XGBoost'],
  },
  {
    key: 'greatsword',
    name: 'Layered Greatsword',
    type: 'Greatsword',
    domain: 'Deep Learning',
    flavor: 'Heavy, many-layered steel. Slow to forge, devastating once trained.',
    description:
      'Building neural network architectures including CNNs, RNNs, and Transformers for computer vision, sequence modeling, and representation learning.',
    tools: ['PyTorch', 'TensorFlow', 'Keras'],
    related: ['pneumonia'],
  },
  {
    key: 'staff',
    name: 'Staff of Retrieval',
    type: 'Catalyst',
    domain: 'Generative AI & LLMs',
    flavor: 'Channels the knowledge of a thousand tomes, and cites its sources.',
    description:
      'Developing LLM-based systems using prompt engineering, vector databases, and RAG pipelines to create intelligent, context-aware applications.',
    tools: ['Hugging Face', 'LangChain', 'LlamaIndex', 'OpenAI API', 'Anthropic API', 'FAISS', 'Weaviate'],
  },
  {
    key: 'bow',
    name: "Analyst's Longbow",
    type: 'Bow',
    domain: 'Data Science & Analytics',
    flavor: 'Finds the signal from very far away.',
    description:
      'Analyzing and modeling complex datasets to extract insights, build predictive systems, and support data-driven decision making.',
    tools: ['Pandas', 'NumPy', 'Matplotlib', 'Seaborn', 'Plotly'],
    related: ['pulseboard'],
  },
  {
    key: 'maul',
    name: 'Pipeline Maul',
    type: 'Great Hammer',
    domain: 'Data Engineering',
    flavor: 'Not elegant. Moves an enormous amount of data anyway.',
    description:
      'Designing efficient data pipelines, storage layers, and processing workflows to handle structured and unstructured data at scale.',
    tools: ['MongoDB', 'PostgreSQL', 'Redis'],
  },
  {
    key: 'shield',
    name: 'Gateway Chakram',
    type: 'Chakram',
    domain: 'Backend & APIs',
    flavor: 'Every request goes out. Every response comes back.',
    description:
      'Engineering scalable backend services and APIs using Python and FastAPI to support AI workflows, analytics, and production systems.',
    tools: ['FastAPI', 'Node.js', 'REST APIs'],
  },
  {
    key: 'armor',
    name: "Builder's Twin Daggers",
    type: 'Twin Daggers',
    domain: 'AI Products & Systems',
    flavor: 'One blade for the model, one for the product. They strike together.',
    description:
      'Building end-to-end AI-powered products by combining models, data, systems, and UX into impactful, production-ready solutions.',
    tools: ['Docker', 'AWS', 'MLflow', 'Git', 'GitHub'],
  },
  {
    key: 'tome',
    name: "Experimenter's Tome",
    type: 'Tome',
    domain: 'Research & Experimentation',
    flavor: 'Half the pages are failed experiments. That is the useful half.',
    description:
      'Exploring new ideas through research, experimentation, and model evaluation with experience in academic and applied research environments.',
    tools: ['Jupyter Notebook', 'Google Colab'],
  },
  {
    key: 'ring',
    name: "Seer's Shuriken",
    type: 'Shuriken',
    domain: 'Computer Vision',
    flavor: 'It finds its mark before you do.',
    description: 'Working with images and video: object detection, tracking, and landmark estimation.',
    tools: ['OpenCV', 'YOLO', 'MediaPipe'],
    related: ['pneumonia'],
  },
  {
    key: 'talisman',
    name: 'Kunai of Three Tongues',
    type: 'Kunai',
    domain: 'Core Languages',
    flavor: 'Three blades, three tongues, one throw.',
    description: 'The languages underneath everything else in this forge.',
    tools: ['Python', 'R', 'JavaScript'],
  },
];

// The Forge of Creation (PRD 4.3): every skill is a piece of gear floating over its own
// pedestal. The four categories set the pedestals' colour and which side of the forge
// they stand on (left or right), in this order from the back of the room to the front.
// Each skill can also take:
//   level: a short word you choose, e.g. 'Strong', 'Working', 'Learning' (shown as a badge)
//   related: keys of projects that use it, e.g. ['pneumonia']
export const forgeStations = [
  { id: 'intelligence', name: 'Intelligence', theme: 'AI and machine learning', color: 0x5ad1ff, side: 'left', skills: ['longsword', 'greatsword', 'ring', 'bow'] },
  { id: 'arcane', name: 'Arcane Arts', theme: 'Generative AI and LLM systems', color: 0xb08cff, side: 'left', skills: ['staff'] },
  { id: 'engineering', name: 'Engineering', theme: 'Software and data engineering', color: 0xf0b45a, side: 'right', skills: ['talisman', 'shield', 'maul'] },
  { id: 'craft', name: 'Craftsmanship', theme: 'Products, tools and research', color: 0x8fe3b0, side: 'right', skills: ['armor', 'tome'] },
];

// The Hall of Echoes: experience, most recent first.
// `echo` is what the ghost at each memory says (keep it to two short lines);
// the full record below it opens from 'Read full record'.
export const experience = [
  {
    org: 'Rizzume',
    echo: [
      "A friend's startup. On weekends I helped him build the product: AI that reads a résumé against a job and scores it.",
      "Matching engines, claim checks against public code, and scoring APIs that answer in under a second and a half.",
    ],
    roles: [
      {
        title: 'AI Engineer (Freelance)',
        meta: 'Feb 2026 – Present · Freelance',
        bullets: [
          'Architected semantic resume-to-job description matching engines using LangChain, LlamaIndex, and FAISS vector embeddings, boosting skill gap detection accuracy by 42% over legacy keyword parsers.',
          'Engineered an automated claim verification and discrepancy detection pipeline that cross-references candidate competencies against public code repositories and industry taxonomies, delivering instant 0–100 ATS scores.',
          'Built high-throughput, low-latency scoring APIs using Python, FastAPI, and Redis caching to process multi-format resumes, slashing end-to-end evaluation latency to <1.5s at scale.',
        ],
      },
    ],
  },
  {
    org: 'Katalyse AI',
    echo: [
      "2025, Bangalore. I joined as a software engineering intern, building backend services and APIs for AI products in production.",
      "Six months later I moved into data engineering: pipelines that kept data reliable for the analytics and ML teams.",
    ],
    link: 'https://www.linkedin.com/company/katalyse-ai/',
    roles: [
      {
        title: 'Data Engineer',
        meta: 'Jul 2025 – Oct 2025 · Hybrid · Bangalore',
        bullets: [
          'Designed and maintained data pipelines to support analytics and machine learning workflows.',
          'Worked with structured and semi-structured data to enable reliable ingestion and transformation.',
          'Collaborated with AI teams to ensure data quality, availability, and consistency across systems.',
          'Improved data reliability to support data-driven decision-making across products.',
        ],
      },
      {
        title: 'Software Engineering Intern',
        meta: 'Jan 2025 – Jun 2025 · Hybrid · Bangalore',
        bullets: [
          'Developed and maintained backend services for AI-driven applications in a production environment.',
          'Built and optimized RESTful APIs with a focus on scalability, performance, and clean architecture.',
          'Collaborated with ML and product teams to integrate models into real-world systems.',
          'Improved system stability through debugging, testing, and performance optimization.',
        ],
      },
    ],
  },
  {
    org: 'Manga Rabbit HoméNoba',
    echo: [
      "Three years and three roles: chief technology officer, data analyst and, early on, senior video editor.",
      "As CTO I led technology, analytics and product, and built the dashboards we ran the company on.",
    ],
    link: 'https://www.linkedin.com/company/manga-rabbit/',
    roles: [
      {
        title: 'Chief Technology Officer',
        meta: 'Nov 2021 – Oct 2024',
        bullets: [
          'Led end-to-end technology strategy, analytics, and product development.',
          'Oversaw data-driven decision-making across content, growth, and operations.',
          'Managed cross-functional teams spanning tech, design, and media.',
          'Built internal tools and dashboards to track performance and engagement.',
        ],
      },
      {
        title: 'Data Analyst',
        meta: 'May 2022 – Jul 2023',
        bullets: [
          'Analyzed business and content performance data to support strategic decisions.',
          'Built dashboards and reports for trend analysis and insights.',
          'Applied statistical techniques to identify growth opportunities.',
          'Worked closely with leadership to translate data into action.',
        ],
      },
      {
        title: 'Senior Video Editor',
        meta: 'Nov 2021 – May 2022',
        bullets: [
          'Created high-quality video content using professional editing pipelines.',
          'Worked on animation, character design, and visual storytelling.',
          'Optimized videos for engagement and platform-specific formats.',
          'Collaborated with creative teams to maintain consistent branding.',
        ],
      },
    ],
  },
  {
    org: 'IIT Bombay',
    echo: [
      "2024, a remote research internship with the EdTech Society at IIT Bombay.",
      "Statistical analysis of large academic datasets, some computer vision, and careful evaluation of every model.",
    ],
    link: 'https://www.linkedin.com/school/iit-bombay/',
    roles: [
      {
        title: 'Research Intern — EdTech Society',
        meta: 'Apr 2024 – Sep 2024 · Remote',
        bullets: [
          'Conducted statistical data analysis to extract insights from large academic datasets.',
          'Applied computer vision techniques for image processing and analysis tasks.',
          'Evaluated model performance using quantitative metrics and experimental validation.',
          'Documented research findings and contributed to structured technical reports.',
        ],
      },
    ],
  },
  {
    org: 'GDSC - DYPCET',
    echo: [
      "Google Developer Student Clubs at DYPCET. I made technical content for student developers.",
      "Workshops, events, and watching the numbers to see what actually helped.",
    ],
    link: 'https://www.linkedin.com/company/google-developer-student-clubs/',
    roles: [
      {
        title: 'Content Creator — DYPCET',
        meta: 'Apr 2023 – Sep 2024',
        bullets: [
          'Produced technical and educational content for developer-focused audiences.',
          'Supported community growth through workshops, events, and online engagement.',
          'Used analytics to track reach, engagement, and content effectiveness.',
          'Collaborated with student developers to promote tech initiatives on campus.',
        ],
      },
    ],
  },
  {
    org: 'RISE Media',
    echo: [
      "RISE Media. First as a machine learning intern, predicting how content would perform.",
      "Later as a freelance content specialist, turning engagement data into SEO and content strategy.",
    ],
    link: 'https://www.linkedin.com/company/rise-media/',
    roles: [
      {
        title: 'Content Specialist (Freelance)',
        meta: 'Mar 2024 – Aug 2024 · Remote',
        bullets: [
          'Designed data-backed content strategies focused on SEO and audience growth.',
          'Analyzed engagement metrics to refine content performance and visibility.',
          'Integrated analytical insights into editorial decision-making.',
          'Delivered consistent, high-quality content under tight deadlines.',
        ],
      },
      {
        title: 'Machine Learning Intern',
        meta: '2023 – 2024',
        bullets: [
          'Built and evaluated machine learning models for content performance prediction and trend analysis.',
          'Performed data preprocessing, feature engineering, and exploratory data analysis on engagement datasets.',
          'Automated data pipelines for loading, cleaning, and analyzing large-scale content metrics.',
          'Translated ML insights into actionable recommendations for content strategy and growth.',
        ],
      },
    ],
  },
  {
    org: 'NetEase Games',
    freelance: true, // sits in the Hall's conference room
    echo: [
      "July 2024: beta testing Marvel Rivals.",
      "I tested mechanics, balance and performance, and wrote up every bug with steps to reproduce it.",
    ],
    roles: [
      {
        title: 'Marvel Rivals – Beta Tester',
        meta: 'Jul 2024 · Remote',
        bullets: [
          'Tested gameplay mechanics, balance, and performance across multiple scenarios.',
          'Identified and documented bugs with reproducible steps and detailed reports.',
          'Provided structured feedback on UX, progression systems, and gameplay flow.',
          'Collaborated with testing teams to improve overall game stability.',
        ],
      },
    ],
  },
  {
    org: 'White Shadows Esports',
    echo: [
      "2023, machine learning intern at White Shadows Esports.",
      "I trained models in PyTorch and TensorFlow on gaming and performance data, and built dashboards to explain them.",
    ],
    link: 'https://www.linkedin.com/company/white-shadows-esports/',
    roles: [
      {
        title: 'Machine Learning Intern',
        meta: 'Mar 2023 – Aug 2023',
        bullets: [
          'Built and trained machine learning models using PyTorch and TensorFlow.',
          'Performed data preprocessing, feature engineering, and exploratory analysis.',
          'Created visual dashboards to communicate model insights and trends.',
          'Applied ML techniques to gaming and performance analytics use cases.',
        ],
      },
    ],
  },
  {
    org: 'DYPCET',
    echo: [
      "Placement coordinator at my college, 2022 to 2023.",
      "Between students, faculty and recruiters: drives, training sessions, and a lot of data on who was eligible for what.",
    ],
    link: 'https://www.linkedin.com/school/dypcet/',
    roles: [
      {
        title: 'Placement Coordinator',
        meta: 'Oct 2022 – Aug 2023',
        bullets: [
          'Coordinated placement activities between students, faculty, and recruiters.',
          'Managed data related to student profiles, eligibility, and recruitment drives.',
          'Organized training sessions and placement-related events.',
          'Developed leadership and program management skills in a high-responsibility role.',
        ],
      },
    ],
  },
  {
    org: 'Subway',
    lounge: true, // sits in the Hall's lounge
    echo: [
      "May to October 2021: making sandwiches at Subway.",
      "Quick hands, long queues, and staying calm when the rush hit.",
    ],
    roles: [
      {
        title: 'Sandwich Maker',
        meta: 'May 2021 – Oct 2021',
        bullets: ['Made sandwiches and salads to order for customers at the counter.', 'Kept up with the queue during busy rushes.'],
      },
    ],
  },
  {
    org: 'Birch Biosciences',
    freelance: true, // sits in the Hall's conference room
    echo: [
      "Web designer, 2020 to 2021.",
      "Clean layouts in Figma, built from business requirements and refined with the people who would use them.",
    ],
    link: 'https://www.linkedin.com/company/birch-biosciences/',
    roles: [
      {
        title: 'Web Designer',
        meta: '2020 – 2021',
        bullets: [
          'Designed clean and intuitive UI layouts using Figma.',
          'Translated business requirements into functional design systems.',
          'Ensured usability, consistency, and visual clarity across pages.',
          'Worked closely with stakeholders to iterate on designs.',
        ],
      },
    ],
  },
  {
    org: 'Redwolf',
    freelance: true, // sits in the Hall's conference room
    echo: [
      "Graphic design for Redwolf, 2019 to 2020.",
      "Merchandise and campaign creatives in Photoshop, Illustrator, Canva and Figma, delivered on tight timelines.",
    ],
    link: 'https://www.linkedin.com/company/redwolf/',
    roles: [
      {
        title: 'Graphic Design Artist',
        meta: '2019 – 2020',
        bullets: [
          'Designed digital creatives for merchandise and branding campaigns.',
          'Worked with Photoshop, Illustrator, Canva, and Figma.',
          'Delivered production-ready assets under tight timelines.',
          'Maintained visual consistency across product lines.',
        ],
      },
    ],
  },
  {
    org: 'ComicSense',
    freelance: true, // sits in the Hall's conference room
    echo: [
      "Where it started: graphic design at ComicSense, 2018.",
      "Illustrations and promotional art for comic products. The foundation for everything visual since.",
    ],
    link: 'https://www.linkedin.com/company/comicsense/',
    roles: [
      {
        title: 'Graphic Designer',
        meta: '2018 – 2019',
        bullets: [
          'Created illustrations and promotional assets for comic-related products.',
          'Assisted in branding and visual identity development.',
          'Converted creative concepts into print and digital designs.',
          'Built a strong foundation in visual design and creative workflows.',
        ],
      },
    ],
  },
  {
    org: 'Nagpur SPCA',
    lounge: true, // sits in the Hall's lounge
    echo: [
      "Every summer vacation from 2017 until the 2020 lockdown, I volunteered at the Nagpur SPCA, a shelter for old and abandoned dogs.",
      "Feeding them, cleaning kennels, and helping with the paperwork that gets a dog a home.",
    ],
    roles: [
      {
        title: 'Volunteer',
        meta: 'Summer vacations, 2017 – 2019 · Nagpur',
        bullets: ['Cared for old and abandoned dogs at the shelter.', 'Fed the dogs and cleaned the kennels.', 'Helped with adoption paperwork.'],
      },
    ],
  },
  {
    org: 'Nagpur Anime Club',
    lounge: true, // sits in the Hall's lounge
    echo: [
      "Backstage at CosCon, the Nagpur Anime Club's cosplay convention, every Halloween from 2019 to 2025.",
      "Fixing costumes at the last minute, and making sure everyone walked on stage at the right moment.",
    ],
    roles: [
      {
        title: 'Backstage Volunteer',
        meta: 'CosCon, every Halloween 2019 – 2025 · Nagpur',
        bullets: ['Helped cosplayers backstage with their costumes.', 'Coordinated when each cosplayer went on stage.'],
      },
    ],
  },
  // Two jobs under NDA: dark ghosts in the shadowy corner of the Hall. Keep the hints small.
  {
    org: 'Classified',
    nda: true,
    echo: ['10**100. Surely that means something.', 'Ask me again some other year.'],
    roles: [{ title: 'Under NDA', meta: 'Details under NDA', bullets: ['The details of this work are covered by a non-disclosure agreement.'] }],
  },
  {
    org: 'Redacted',
    nda: true,
    echo: ["Some other day, pal. World's a big place.", 'Ask me again some other year.'],
    roles: [{ title: 'Under NDA', meta: 'Details under NDA', bullets: ['The details of this work are covered by a non-disclosure agreement.'] }],
  },
  // `side: 'right'` puts a shadow in the corner right of the cabins instead
  {
    org: 'Sealed',
    nda: true,
    side: 'right',
    echo: ['Some doors stay shut. Some garages too.', 'Ask me again some other year.'],
    roles: [{ title: 'Under NDA', meta: 'Details under NDA', bullets: ['The details of this work are covered by a non-disclosure agreement.'] }],
  },
];

// The Forgotten Dungeons: one chamber per project (PRD 4.4).
// Fields left empty are hidden in the game. Fill them in to show them:
//   problem, solution, challenges, results: short paragraphs
//   tech, features: lists of short strings
//   image: a screenshot in public/, e.g. 'projects/rala.png'
export const projects = [
  {
    key: 'threadline',
    title: 'Threadline',
    kind: 'AI fashion assistant · in progress',
    chamber: 'The Unfinished Atelier',
    // still being built: the chamber is a workshop under construction, and it holds no relic
    wip: true,
    status: 'The digital closet, outfit ideas, the stylist chat and matching a found item work today; feedback, evals and metrics are being built now.',
    description:
      'A fashion assistant built around a digital closet. Photograph your clothes, and an AI tags each piece; then it suggests outfits from what you already own, explains its picks, and tells you how something you found in a shop would work with your wardrobe.',
    problem:
      'Most people forget half of what they own, and "what should I wear?" gets answered from the same few pieces. Styling apps either ignore your real wardrobe or ask you to tag every item by hand.',
    solution:
      'Threadline does the tagging with a vision model, keeps the closet in MongoDB and S3, and builds outfits with plain scoring rules (slots, colour, formality, pattern, style) so results are repeatable. The LLM only reads the request and writes the reasons, and a grounding check rejects any item that is not in the outfit or not in your closet. A router agent decides what each chat message needs.',
    tech: ['Python', 'FastAPI', 'LangGraph', 'LangChain', 'Gemini', 'Cohere', 'Langfuse', 'MongoDB', 'Redis', 'Weaviate', 'AWS S3', 'Docker', 'pytest', 'React', 'TypeScript', 'Vite', 'Tailwind CSS'],
    features: [
      'Digital closet: upload a photo, get an AI suggestion for category, colour, season and style, then review, edit, filter or delete',
      'Outfit ideas from occasion, formality, season, weather and style, as a LangGraph flow with a grounding check and a retry',
      'Follow-ups on the same conversation ("swap the shoes"), saved per thread',
      'Match a found item: photograph something in a shop and see which outfits from your closet it fits',
      'A stylist chat with a router agent that picks the right flow for each message',
      'Photo safety: documents, drawings and anything that is not clothing are rejected and deleted at once',
      'Tracing and versioned prompts in Langfuse, with images masked out of every trace',
    ],
    next: ['Feedback, personal ranking and evals (in progress)', 'Shopping suggestions', 'Inspiration boards'],
    challenges: '',
    results: '',
    image: '',
    links: [
      { label: 'AI agent on GitHub', url: 'https://github.com/autumn0w0/Threadline-AI-Agent' },
      { label: 'Web app on GitHub', url: 'https://github.com/autumn0w0/Threadline-FE' },
    ],
  },
  {
    key: 'botsmith',
    title: 'BotSmith',
    kind: 'Final year project · low-code LLM platform',
    chamber: 'The Golem Foundry',
    description:
      'A low-code platform for building LLM chatbots, RAG assistants and multi-agent workflows on a drag-and-drop canvas, then serving them through a REST API or an embeddable chat widget.',
    problem:
      'Building a chatbot or AI agent usually means wiring LLMs, prompts, memory, vector stores and tools together by hand in code, which makes it slow to try ideas and hard for non-developers to take part.',
    solution:
      'BotSmith turns each of those pieces into a node on a visual canvas. You connect nodes, test the flow in the built-in chat, and deploy it with one click. It is my undergraduate final year project, built on top of the open-source Flowise project (Apache 2.0) and extended and rebranded into a complete platform.',
    tech: ['React', 'Vite', 'Material UI', 'React Flow', 'Node.js', 'Express', 'TypeORM', 'LangChain.js', 'LangGraph', 'LlamaIndex', 'TypeScript', 'Turborepo', 'Docker'],
    features: [
      'Visual flow builder: drag nodes onto a canvas, wire them together and run the flow right away',
      '200+ nodes for chat models, embeddings, document loaders, vector stores, memory, retrievers and tools',
      'RAG over uploaded documents, with source citations',
      'Multi-agent and sequential-agent flows with conditions, loops, shared state and human-in-the-loop approval',
      '50+ ready-made templates, such as customer support and text-to-SQL',
      'Every flow gets a prediction API, streaming, API keys, rate limiting and an embeddable chat widget',
      'Optional tracing with LangSmith, Langfuse, LangWatch or Lunary',
    ],
    challenges: '',
    results: '',
    image: '',
    links: [{ label: 'View on GitHub', url: 'https://github.com/autumn0w0/Bot-smith' }],
  },
  {
    key: 'warden',
    title: 'Warden AI',
    kind: 'AI risk & governance auditing',
    chamber: "The Warden's Watch",
    description:
      'Checks an AI system before it ships. Point it at a dataset, a trained model, an LLM endpoint and governance documents, and it returns one risk score from 0 to 100 plus an audit-ready PDF or JSON report.',
    problem:
      'Teams shipping ML classifiers and LLM apps check each risk with a different tool: a script for data quality, another for bias, a manual pass for prompt injection and a spreadsheet for regulations such as the EU AI Act or NIST AI RMF.',
    solution:
      'Warden AI puts every check into one workflow, like a security scanner for machine-learning systems. Five modules run in order: intake, data and model risk, security and explainability, governance, and scoring. Every finding uses the same format and rolls up into one weighted score. A check that was not run is marked as not assessed, so it never looks like a clean result.',
    tech: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Prisma', 'PostgreSQL', 'Zod', 'Recharts', 'PDFKit', 'Upstash Redis', 'Python', 'FastAPI', 'pandas', 'scikit-learn', 'SHAP'],
    features: [
      'A 4-step intake wizard with a suggested EU AI Act risk tier',
      'Data-quality checks, class imbalance and fairness metrics (Four-Fifths Rule, demographic parity, equalized odds)',
      'Opt-in, rate-bounded security probes based on the OWASP LLM Top 10 and MITRE ATLAS',
      'Global and per-row SHAP explanations',
      'Control catalogues for the EU AI Act, NIST AI RMF, ISO/IEC 42001, OWASP and MITRE ATLAS, with remediation tracking',
      'A weighted 0–100 risk score, prioritised fixes, comparison with past audits, and PDF or JSON export',
    ],
    challenges: '',
    results: '',
    image: '',
    links: [{ label: 'View on GitHub', url: 'https://github.com/autumn0w0/Warden-AI' }],
  },
  {
    key: 'rala',
    title: 'Rala.ai',
    kind: 'AI esports coach',
    chamber: "The Duelist's Arena",
    description:
      'An AI-powered esports coach that analyzes gameplay in real time to deliver data-driven insights and performance improvements.',
    problem: '',
    solution: '',
    tech: [],
    features: [],
    challenges: '',
    results: '',
    image: '',
    links: [{ label: 'Visit rala.ai', url: 'https://www.rala.ai/' }],
  },
  {
    key: 'pulseboard',
    title: 'PulseBoard.ai',
    kind: 'Data-to-dashboard platform',
    chamber: 'The Vault of Living Charts',
    description:
      'A data-to-dashboard platform that transforms raw datasets into interactive, insight-driven visualizations using AI.',
    problem: '',
    solution: '',
    tech: [],
    features: [],
    challenges: '',
    results: '',
    image: '',
    links: [{ label: 'View on GitHub', url: 'https://github.com/autumn0w0/PulseBoard-AI-Agent' }],
  },
  {
    key: 'pneumonia',
    title: 'Pneumonia Classification on TPU',
    kind: 'Medical imaging · deep learning',
    chamber: "The Healer's Sanctum",
    description:
      'A deep learning system for pneumonia detection from chest X-rays, trained and optimized on TPU for high-performance medical image classification.',
    problem: '',
    solution: '',
    tech: [],
    features: [],
    challenges: '',
    results: '',
    image: '',
    links: [{ label: 'View on GitHub', url: 'https://github.com/autumn0w0/Pneumonia-Classification-on-TPU' }],
  },
  {
    key: 'deepfake',
    title: 'Deepfake Audio Detector',
    kind: 'Audio deepfake detection · deep learning',
    chamber: 'The Chamber of False Voices',
    description:
      'Tells fake (spoofed) speech apart from real speech. Each clip becomes a log-mel spectrogram, and an ImageNet-pretrained EfficientNet-B0 with a new two-class head classifies it. Trained and tested on ASVspoof 2019 Logical Access.',
    problem:
      'Synthetic and converted voices are getting hard to tell from real ones. The first version of this project also looked better than it was: a random split put the same speakers and attacks in both training and testing, so it reported about 99.9% accuracy but only about 80% on new data.',
    solution:
      'The rebuild uses the official ASVspoof train, dev and eval splits, so the final test only has unseen speakers and attacks. Training and testing share one preprocessing module, and the model is scored with EER, the standard ASVspoof metric, plus balanced accuracy, because about 90% of the clips are fake.',
    tech: ['Python', 'PyTorch', 'torchaudio', 'EfficientNet-B0', 'scikit-learn', 'pandas', 'matplotlib'],
    features: [
      'Audio-to-log-mel-spectrogram pipeline shared by training and testing',
      'Official ASVspoof 2019 LA splits (train / dev / eval)',
      'Class-weighted loss, and a decision threshold picked on dev',
      'EER overall and for each attack type, balanced accuracy and a confusion matrix',
      'Seeded runs, early stopping and safe checkpoint loading',
      'Can check any single audio file',
    ],
    challenges:
      'Finding and fixing a train/test preprocessing mismatch and the data leakage from the random split, which together made the first version look far better than it was.',
    results: '',
    image: '',
    links: [{ label: 'View on GitHub', url: 'https://github.com/autumn0w0/asvspoof-deepfake-audio-detector' }],
  },
  {
    key: 'kravings',
    title: 'Kravings',
    kind: 'Food recommendation system',
    chamber: 'The Hearth of Cravings',
    description:
      'A food recommendation system that suggests dishes based on what you love and what you are craving, filtered by cuisine, taste and diet.',
    problem: '',
    solution:
      'Dishes are compared on their name, keywords and description (TF-IDF) and on their cuisine, taste, diet and meat. A Streamlit app has three tabs: find dishes similar to one you love, find dishes by craving (for example "creamy curry" or "noodle soup"), and browse the whole dataset.',
    tech: ['Python', 'scikit-learn', 'pandas', 'Streamlit'],
    features: [
      'Similar dishes to one you love, with diet and cuisine filters',
      'Search by craving: cuisine, taste, meat, diet and free text',
      'A searchable table of every dish',
    ],
    challenges: '',
    results: '',
    image: '',
    links: [{ label: 'View on GitHub', url: 'https://github.com/autumn0w0/KRAVINGS-Food_Recommendation_System' }],
  },
];
export const allProjectsUrl = 'https://github.com/autumn0w0?tab=repositories';

// The six locations of the Forgotten Kingdom (PRD section 3.2).
// road / landmark are screen-space map coordinates: x to the east, y to the north.
export const locations = [
  {
    id: 'camp',
    name: 'The Ashen Camp',
    section: 'About me',
    blurb: 'A quiet camp in the ruins, around a fire that never goes out.',
    map: [0, 0],
  },
  {
    id: 'academy',
    name: 'The Academy of Knowledge',
    section: 'Education',
    dir: 'west',
    open: true,
    blurb: 'An old academy of floating books, kept by the Archivist.',
    road: [-22.83, 7.42],
    landmark: [-19.97, 6.49],
    map: [0, 16],
    torch: true,
  },
  {
    id: 'forge',
    name: 'The Forge of Creation',
    section: 'Skills',
    dir: 'east',
    open: true,
    blurb: 'A blacksmith’s forge where every skill is a piece of crafted gear.',
    road: [22.83, 7.42],
    landmark: [19.97, 6.49],
    map: [17, 0],
    torch: true,
  },
  {
    id: 'dungeons',
    name: 'The Forgotten Dungeons',
    section: 'Projects',
    dir: 'south-west',
    open: true,
    blurb: 'Chambers deep underground. Each one holds a project.',
    road: [-14.11, -19.42],
    landmark: [-22.34, -30.74],
    map: [-17, 0],
    torch: true,
  },
  {
    id: 'hall',
    name: 'The Hall of Echoes',
    section: 'Experience',
    dir: 'south-east',
    open: true,
    blurb: 'A hall of statues and memories, one for every place I’ve worked.',
    road: [14.11, -19.42],
    landmark: [22.34, -30.74],
    map: [0, -15],
    torch: true,
  },
  {
    id: 'gate',
    name: 'The Eternal Gate',
    section: 'Contact',
    dir: 'north',
    open: true,
    blurb: 'The great gate at the edge of the kingdom. Its guardian carries my contact details.',
    road: [0.0, 24.0],
    landmark: [0.0, 22.0],
    map: [15, 17],
    torch: true,
  },
];
