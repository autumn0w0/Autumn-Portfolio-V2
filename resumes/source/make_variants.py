"""Build role-specific resumes from the base resume: same header, education and
left column; the title line, projects and skills change per role."""
import subprocess, sys

base = open('Akhilesh_Damke_Resume.tex').read()
pre, rest = base.split(r'\section{Projects}', 1)
post = rest[rest.index(r'\end{minipage}' + '\n' + r'\end{document}'):]

GH = 'https://github.com/autumn0w0/'
L = {
 'threadline': rf"\lnk{{{GH}Threadline-AI-Agent}}{{GitHub: AI agent}} \textbullet\ \lnk{{{GH}Threadline-FE}}{{web app}}",
 'threadline_fe': rf"\lnk{{{GH}Threadline-FE}}{{GitHub: web app}} \textbullet\ \lnk{{{GH}Threadline-AI-Agent}}{{agent}}",
 'pulse': rf"\lnk{{{GH}PulseBoard-AI-Agent}}{{GitHub: AI agent}} \textbullet\ \lnk{{{GH}PulseBoard-UI}}{{web app}}",
 'pulse_fe': rf"\lnk{{{GH}PulseBoard-UI}}{{GitHub: web app}} \textbullet\ \lnk{{{GH}PulseBoard-AI-Agent}}{{agent}}",
 'warden': rf"\lnk{{{GH}Warden-AI}}{{GitHub}}",
 'rala': r"\lnk{https://rala.framer.ai/}{Website}",
 'botsmith': rf"\lnk{{{GH}Bot-smith}}{{GitHub}}",
 'kingdom': rf"\lnk{{{GH}Autumn-Portfolio-v2}}{{GitHub}}",
 'autumn': rf"\lnk{{https://autumn-portfolio-delta.vercel.app/}}{{Live}} \textbullet\ \lnk{{{GH}Autumn-Portfolio}}{{GitHub}}",
 'kravings': rf"\lnk{{{GH}KRAVINGS-Food_Recommendation_System}}{{GitHub}}",
 'deepfake': rf"\lnk{{{GH}asvspoof-deepfake-audio-detector}}{{GitHub}}",
 'pneumonia': rf"\lnk{{{GH}Pneumonia-Classification-on-TPU}}{{GitHub}}",
}

def proj(title, url, links, bullets):
    items = '\n'.join(f'  \\item {b}' for b in bullets)
    return f"\\projl{{{title}}}{{{url}}}{{{links}}}\n\\begin{{itemize}}\n{items}\n\\end{{itemize}}\n\n"

P = {}
# ---------------- AI engineering ----------------
P['threadline'] = proj('Threadline: AI Fashion Assistant', GH+'Threadline-AI-Agent', L['threadline'], [
 r"\textbf{Digital closet}: a vision LLM tags each photo with \textbf{4 attributes} (category, colour, season, style) and rejects non-clothing images.",
 r"\textbf{LangGraph} outfit flow scores items on \textbf{5 rules} (slots, colour, formality, pattern, style); the LLM only parses requests and explains picks.",
 r"\textbf{Grounding check} with retry rejects items not in your closet; follow-ups (``swap the shoes'') saved per thread.",
 r"\textbf{Router agent} picks the flow per message; \textbf{Langfuse} tracing with versioned prompts.",
 r"\textit{Tech:} FastAPI, Gemini, MongoDB, Redis, Weaviate, S3, Docker, React."])
P['rala'] = proj('Rala.ai: AI Gaming Coach', 'https://rala.framer.ai/', L['rala'], [
 r"Real-time coach for \textbf{3 games} (Valorant, Dota 2, CS2) via \textbf{4 game-data integrations} (Overwolf, Riot API, OpenDota, CS2 GSI).",
 r"\textbf{Multi-agent LangGraph} for analysis, retrieval and coaching, with \textbf{RAG over pgvector}.",
 r"\textbf{OpenCV + YOLO} vision microservice and \textbf{voice coaching} via \textbf{2 speech services} (Deepgram, ElevenLabs) over Socket.IO.",
 r"\textit{Tech:} TypeScript, Fastify, PostgreSQL, BullMQ, Claude API."])
P['botsmith'] = proj('BotSmith: Low-Code LLM Platform', GH+'Bot-smith', L['botsmith'], [
 r"Drag-and-drop builder for \textbf{chatbots, RAG assistants} and \textbf{multi-agent} workflows with \textbf{200+ nodes} (LLMs, embeddings, vector stores, memory, tools).",
 r"\textbf{Multi-agent and sequential flows} with conditions, loops, shared state and \textbf{human-in-the-loop} approval; \textbf{50+ templates}.",
 r"Every flow gets a \textbf{prediction API}, streaming, API keys, rate limiting and an embeddable widget; \textbf{4 tracing integrations}.",
 r"\textit{Tech:} LangChain.js, LangGraph, LlamaIndex, Node.js, TypeScript, React, Docker. Published in \textbf{IJCRT 2025}."])
P['pulse'] = proj('PulseBoard.ai: Data-to-Dashboard', GH+'PulseBoard-AI-Agent', L['pulse'], [
 r"Ingests CSV/Excel/JSON \textbf{up to 50\,MB}, detects types and column roles, and loads it into \textbf{PostgreSQL}.",
 r"\textbf{1 Gemini call} picks \textbf{4--8 KPIs} and \textbf{6--10 charts} (\textbf{9 types}) from precomputed candidates, \textbf{in under a minute}.",
 r"Charts compile to validated \textbf{read-only SQL}; a \textbf{rule-based fallback} gives \textbf{100\%} of uploads a dashboard.",
 r"\textbf{AI analyst chat} behind a \textbf{sqlglot guard} (\textbf{3 self-correcting retries}); chat restyling and \textbf{Excel} export.",
 r"\textit{Tech:} FastAPI, SQLAlchemy, pandas, Docker, React, Plotly."])
P['warden'] = proj('Warden AI: AI Risk \\& Governance Auditor', GH+'Warden-AI', L['warden'], [
 r"\textbf{5-module audit pipeline} (data/model risk, security, explainability, governance, scoring) gives one \textbf{0--100 risk score}.",
 r"\textbf{3 fairness metrics} (Four-Fifths, demographic parity, equalized odds) and \textbf{SHAP} explanations.",
 r"Rate-bounded \textbf{LLM security probes} from \textbf{OWASP LLM Top 10} and \textbf{MITRE ATLAS}; controls for \textbf{5 frameworks} incl.\ the \textbf{EU AI Act}.",
 r"\textit{Tech:} Next.js, Prisma, PostgreSQL, FastAPI, scikit-learn; \textbf{130+ backend tests}."])

# ---------------- Frontend ----------------
P['kingdom'] = proj('The Forgotten Kingdom: 3D RPG Portfolio', GH+'Autumn-Portfolio-v2', L['kingdom'], [
 r"Isometric dark-fantasy \textbf{RPG portfolio} in \textbf{Three.js} and \textbf{Vite} ($\sim$\textbf{16k lines} of JS, no framework): \textbf{6 explorable locations}, each a section of my resume.",
 r"Real-time combat across \textbf{5 trial arenas} with enemy AI, \textbf{10 weapons} with their own animations, spells, relics and a 2-phase final boss.",
 r"Custom \textbf{HUD, dialogue, panels} and save system; keyboard and \textbf{touch joystick} for phones, plus a plain \textbf{one-page overview} for recruiters.",
 r"All text comes from \textbf{one content file}, so the game and the overview never drift; static deploy to Vercel/Netlify."])
P['pulse_fe'] = proj('PulseBoard.ai: Dashboard Web App', GH+'PulseBoard-UI', L['pulse_fe'], [
 r"\textbf{React + TypeScript} app that turns an upload into a \textbf{one-screen bento dashboard} of \textbf{4--8 KPI cards} and \textbf{6--10 charts}.",
 r"\textbf{9 chart types} in \textbf{Plotly} (bar, line, area, pie, scatter, histogram, heatmap, map, table), restyled by chat, card menu or \textbf{drag and drop}.",
 r"\textbf{AI analyst chat} panel: answers as KPI, chart or table, with follow-up questions and \textbf{pin-to-dashboard}.",
 r"\textit{Tech:} React, TypeScript, Vite, Tailwind CSS, shadcn/ui, \textbf{TanStack Query}, Plotly."])
P['warden_fe'] = proj('Warden AI: AI Audit Dashboard', GH+'Warden-AI', L['warden'], [
 r"\textbf{Next.js} app with a \textbf{4-step intake wizard} that suggests an EU AI Act risk tier, validated end to end with \textbf{Zod}.",
 r"Results dashboard in \textbf{Recharts}: a \textbf{0--100 risk score}, prioritised fixes and comparison with past audits.",
 r"Remediation tracking across \textbf{5 framework catalogues}, with \textbf{PDF and JSON} report export.",
 r"\textit{Tech:} Next.js, TypeScript, Tailwind CSS, Prisma, PostgreSQL, Zod, Recharts, Upstash Redis."])
P['botsmith_fe'] = proj('BotSmith: Visual LLM Flow Builder', GH+'Bot-smith', L['botsmith'], [
 r"\textbf{Drag-and-drop canvas} built on \textbf{React Flow}: wire \textbf{200+ node types} together and run the flow in a built-in chat.",
 r"\textbf{50+ templates}, a \textbf{Material UI} interface and an \textbf{embeddable chat widget} for any website, from 1 click.",
 r"\textbf{Turborepo} monorepo sharing TypeScript packages between UI, server and components.",
 r"\textit{Tech:} React, Vite, Material UI, React Flow, TypeScript, Node.js, Express. Published in \textbf{IJCRT 2025}."])
P['autumn'] = proj('Autumn Portfolio: Personal Website', GH+'Autumn-Portfolio', L['autumn'], [
 r"Personal site in \textbf{React 19} with \textbf{Framer Motion} animations and \textbf{Three.js} visuals, deployed on \textbf{Vercel}.",
 r"Sections for experience, projects, skills and \textbf{20 testimonials} from managers and colleagues, as reusable components.",
 r"\textit{Tech:} React, Vite, Tailwind CSS, Framer Motion, Three.js."])

# ---------------- Data science / analytics ----------------
P['pulse_ds'] = proj('PulseBoard.ai: Automated Analytics', GH+'PulseBoard-AI-Agent', L['pulse'], [
 r"Cleans CSV/Excel/JSON uploads \textbf{up to 50\,MB}, detects types and \textbf{column roles} (measure, category, time, place, ID) and loads them into \textbf{PostgreSQL}.",
 r"Computes \textbf{KPI candidates} statistically, then builds \textbf{4--8 KPIs} and \textbf{6--10 charts} (\textbf{9 types}) in \textbf{under a minute}.",
 r"Natural-language \textbf{analyst chat} writes SQL behind a \textbf{read-only guard} with \textbf{3 self-correcting retries}; \textbf{Excel} export with native charts.",
 r"\textit{Tech:} Python, pandas, SQL, PostgreSQL, SQLAlchemy, sqlglot, Gemini, Plotly."])
P['kravings'] = proj('Kravings: Food Recommendation System', GH+'KRAVINGS-Food_Recommendation_System', L['kravings'], [
 r"Content-based recommender over a hand-built dataset of \textbf{250 dishes}, cleaned of duplicate dishes and copied descriptions.",
 r"\textbf{TF-IDF} on text plus one-hot \textbf{4 categorical features} (cuisine, taste, diet, meat), combined into one weighted vector ranked by \textbf{cosine similarity}.",
 r"\textbf{Streamlit} app with \textbf{3 tabs}: similar dishes, search by craving with filters, and the full searchable dataset.",
 r"\textit{Tech:} Python, scikit-learn, pandas, NumPy, SciPy, Streamlit."])
P['deepfake'] = proj('Deepfake Audio Detector', GH+'asvspoof-deepfake-audio-detector', L['deepfake'], [
 r"Classifies log-mel spectrograms with \textbf{EfficientNet-B0} in \textbf{PyTorch} on ASVspoof 2019 LA.",
 r"Found \textbf{data leakage} in a random split (\textbf{99.9\%} reported vs \textbf{80.55\%} on new data); rebuilt on the \textbf{3 official splits} with unseen speakers.",
 r"Scored by \textbf{EER} per attack type and \textbf{balanced accuracy}, as \textbf{$\sim$90\%} of clips are spoofed; threshold tuned on dev.",
 r"\textit{Tech:} Python, PyTorch, torchaudio, scikit-learn, pandas, matplotlib."])
P['warden_ds'] = proj('Warden AI: Model Risk \\& Fairness Auditing', GH+'Warden-AI', L['warden'], [
 r"Data-quality checks, \textbf{class imbalance} and \textbf{3 fairness metrics} (Four-Fifths, demographic parity, equalized odds).",
 r"Global and per-row \textbf{SHAP} explanations for trained models, rolled into one weighted \textbf{0--100 risk score}.",
 r"\textit{Tech:} Python, pandas, scikit-learn, SHAP, FastAPI, PostgreSQL; \textbf{130+ backend tests}."])

# ---------------- Forward deployed engineering ----------------
P['pulse_fde'] = proj('PulseBoard.ai: Data-to-Dashboard', GH+'PulseBoard-AI-Agent', L['pulse'], [
 r"Takes any customer CSV/Excel/JSON \textbf{up to 50\,MB}, detects types and column roles, and loads it into \textbf{PostgreSQL}: a dashboard of \textbf{4--8 KPIs} and \textbf{6--10 charts} \textbf{in under a minute}.",
 r"Built to never fail in front of a user: every chart is validated \textbf{read-only SQL}, and a \textbf{rule-based fallback} gives \textbf{100\%} of uploads a dashboard if the LLM fails.",
 r"\textbf{AI analyst chat} behind a \textbf{sqlglot guard} (1 read-only SELECT, \textbf{3 self-correcting retries}); results ship to \textbf{Excel} with native charts.",
 r"\textit{Tech:} FastAPI, PostgreSQL, SQLAlchemy, Gemini, Docker, React."])
P['warden_fde'] = proj('Warden AI: AI Risk \\& Governance Auditor', GH+'Warden-AI', L['warden'], [
 r"Audits a customer's \textbf{dataset, model, LLM endpoint} and governance docs in one workflow, returning a \textbf{0--100 risk score} and an \textbf{audit-ready PDF/JSON} report.",
 r"Maps findings to \textbf{5 compliance frameworks} (EU AI Act, NIST AI RMF, ISO/IEC 42001, OWASP LLM Top 10, MITRE ATLAS) with \textbf{remediation tracking}.",
 r"Opt-in, \textbf{rate-bounded} security probes and \textbf{3 fairness metrics} with SHAP; unrun checks shown as \textit{not assessed}, never as a pass.",
 r"\textit{Tech:} Next.js, FastAPI, PostgreSQL, Prisma, scikit-learn, Docker; \textbf{130+ backend tests}."])
P['rala_fde'] = proj('Rala.ai: AI Gaming Coach', 'https://rala.framer.ai/', L['rala'], [
 r"Integrated \textbf{4 external data sources} (Overwolf, Riot API, OpenDota, CS2 GSI) to coach players live across \textbf{3 games}.",
 r"\textbf{Multi-agent LangGraph} with \textbf{RAG over pgvector}, an \textbf{OpenCV/YOLO} microservice and \textbf{voice} via \textbf{2 speech APIs}.",
 r"Production setup: \textbf{Socket.IO} real-time updates, \textbf{BullMQ} jobs, Supabase Auth, \textbf{Docker} on \textbf{Vercel + Railway}.",
 r"\textit{Tech:} TypeScript, Fastify, PostgreSQL, Redis, Claude API, Python."])
P['botsmith_fde'] = proj('BotSmith: Low-Code LLM Platform', GH+'Bot-smith', L['botsmith'], [
 r"Lets non-developers build \textbf{chatbots, RAG assistants and agents} from \textbf{200+ nodes} and \textbf{50+ templates} (e.g.\ customer support, text-to-SQL).",
 r"\textbf{1-click deploy}: every flow gets a REST API, streaming, \textbf{API keys, rate limiting} and an \textbf{embeddable widget} for the client's site.",
 r"\textbf{Human-in-the-loop} approval and \textbf{4 tracing integrations} for monitoring in production. Published in \textbf{IJCRT 2025}.",
 r"\textit{Tech:} LangChain.js, LangGraph, Node.js, TypeScript, React, Docker."])

SK = {
 'ai': r"""\section{Technical Skills}
\begin{itemize}
  \item \textbf{Languages:} Python | TypeScript | SQL
  \item \textbf{LLMs \& Agents:} LangChain | LangGraph | LlamaIndex | RAG | Langfuse
  \item \textbf{Vector DBs:} FAISS | Weaviate | pgvector
  \item \textbf{ML \& DL:} PyTorch | TensorFlow | Scikit-learn | OpenCV | YOLO
  \item \textbf{Backend \& MLOps:} FastAPI | Redis | MongoDB | Docker | AWS | GCP
\end{itemize}
""",
 'fde': r"""\section{Technical Skills}
\begin{itemize}
  \item \textbf{Languages:} Python | TypeScript | SQL
  \item \textbf{APIs \& Integration:} FastAPI | REST | Shopify APIs | Socket.IO | Celery
  \item \textbf{AI:} LangChain | LangGraph | LlamaIndex | RAG | FAISS | Weaviate
  \item \textbf{Data:} PostgreSQL | MongoDB | Redis | Pandas
  \item \textbf{Deploy:} Docker | AWS | GCP | Vercel | Railway | Git
\end{itemize}
""",
 'fe': r"""\section{Technical Skills}
\begin{itemize}
  \item \textbf{Languages:} JavaScript | TypeScript | HTML | CSS | Python
  \item \textbf{Frameworks:} React | Next.js | Vite | Three.js | Node.js
  \item \textbf{UI:} Tailwind CSS | shadcn/ui | Material UI | Framer Motion
  \item \textbf{Data \& Viz:} TanStack Query | Zod | Plotly | Recharts | React Flow
  \item \textbf{Tools:} Git | Docker | Vercel | Figma | Prisma
\end{itemize}
""",
 'ds': r"""\section{Technical Skills}
\begin{itemize}
  \item \textbf{Languages:} Python | SQL | R
  \item \textbf{Analysis:} Pandas | NumPy | SciPy | EDA | Feature engineering
  \item \textbf{ML:} Scikit-learn | XGBoost | PyTorch | TensorFlow | SHAP
  \item \textbf{Visualisation:} Matplotlib | Seaborn | Plotly | Streamlit
  \item \textbf{Data:} PostgreSQL | MongoDB | AWS | GCP | Docker
\end{itemize}
""",
}

ROLES = {
 'ai_engineer':     ('AI Engineer', ['threadline', 'rala', 'botsmith', 'pulse'], 'ai'),
 'forward_deployed_engineer': ('Forward Deployed Engineer', ['warden_fde', 'pulse_fde', 'rala_fde', 'botsmith_fde'], 'fde'),
 'data_analyst':    ('Data Scientist \\& Data Analyst', ['pulse_ds', 'kravings', 'deepfake', 'warden_ds'], 'ds'),
}

for key in sys.argv[1:] or ROLES:
    title, projs, sk = ROLES[key]
    tex = pre.replace(r'{\normalsize AI/ML Engineer \& Researcher}', '{\\normalsize ' + title + '}')
    tex += r'\section{Projects}' + '\n\n' + ''.join(P[p] for p in projs) + SK[sk] + post
    name = f'akhilesh_{key}_resume'
    open(name + '.tex', 'w').write(tex)
    for _ in range(2):
        subprocess.run(['pdflatex', '-interaction=nonstopmode', name + '.tex'], capture_output=True)
    pages = subprocess.run(['pdfinfo', name + '.pdf'], capture_output=True, text=True).stdout
    print(name, [l for l in pages.splitlines() if l.startswith('Pages')])
