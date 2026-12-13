/**
 * Course guides: what a course is, what you study, which exams lead to it and where it goes.
 * Written by Seatwise from the standard national curricula (AICTE, NMC, PCI, BCI, UGC model syllabi).
 * Each college sets its own syllabus, so the guide says so on the page.
 * `family` links a course to JoSAA branch families, which is where we have real cut-offs.
 * `keywords` find colleges by name in the AISHE directory, which lists institutions but not their courses.
 */
import type { BranchFamily } from "@/lib/recommend/branches";

export type Stream = "PCM" | "PCB" | "PCMB" | "Commerce" | "Arts" | "Vocational";
export const STREAMS: { key: Stream; label: string; hint: string }[] = [
  { key: "PCM", label: "Science with Maths", hint: "Physics, Chemistry, Maths" },
  { key: "PCB", label: "Science with Biology", hint: "Physics, Chemistry, Biology" },
  { key: "PCMB", label: "Science with both", hint: "Maths and Biology" },
  { key: "Commerce", label: "Commerce", hint: "Accounts, Business, Economics" },
  { key: "Arts", label: "Arts / Humanities", hint: "History, Political Science, Psychology…" },
  { key: "Vocational", label: "Vocational / other", hint: "Vocational subjects, NIOS, other boards" },
];

export type CourseGroup = "Engineering" | "Architecture and design" | "Medicine and health" | "Science and computing" | "Commerce and management" | "Law" | "Arts and humanities" | "Hospitality";

export type Course = {
  slug: string;
  name: string;
  short: string;
  group: CourseGroup;
  degree: string;
  years: string;
  streams: Stream[];
  family?: BranchFamily;
  keywords: string[];
  about: string;
  study: string[];
  suits: string;
  careers: string[];
  admission: string;
};

const ENGG: Stream[] = ["PCM", "PCMB"];
const SCI: Stream[] = ["PCM", "PCB", "PCMB"];
const ANY: Stream[] = ["PCM", "PCB", "PCMB", "Commerce", "Arts", "Vocational"];

export const COURSES: Course[] = [
  {
    slug: "btech-cse", keywords: ["engineering", "technology"], name: "Computer Science Engineering", short: "CSE", group: "Engineering", degree: "B.Tech / B.E.", years: "4 years", streams: ENGG, family: "Computer Science",
    about: "How software and computers work, from algorithms to operating systems, networks and AI. The most applied-for branch in India.",
    study: ["Programming and data structures", "Algorithms and discrete maths", "Operating systems and computer architecture", "Databases and networks", "Machine learning and electives"],
    suits: "You enjoy logic puzzles, maths and building things on a computer.",
    careers: ["Software engineer", "Data scientist or ML engineer", "Product or systems engineer", "Higher studies (M.Tech, MS)", "Startups"],
    admission: "Through JEE Main (NITs, IIITs), JEE Advanced (IITs), BITSAT, VITEEE, SRMJEEE, MET or your state's engineering test.",
  },
  {
    slug: "btech-ece", keywords: ["engineering", "technology"], name: "Electronics and Communication", short: "ECE", group: "Engineering", degree: "B.Tech / B.E.", years: "4 years", streams: ENGG, family: "Electronics",
    about: "Circuits, chips, signals and the systems that carry data, from phones to satellites.",
    study: ["Analog and digital electronics", "Signals and systems", "Communication systems", "VLSI and embedded systems", "Electromagnetics"],
    suits: "You like physics and maths, and want to know how hardware works.",
    careers: ["Chip and VLSI design", "Embedded systems", "Telecom and networking", "Software roles (many ECE graduates move here)", "PSU jobs through GATE"],
    admission: "The same exams as other B.Tech branches.",
  },
  {
    slug: "btech-electrical", keywords: ["engineering", "technology"], name: "Electrical Engineering", short: "EE", group: "Engineering", degree: "B.Tech / B.E.", years: "4 years", streams: ENGG, family: "Electrical",
    about: "Generating, moving and using electrical power, plus control systems and electric machines.",
    study: ["Circuit theory", "Electrical machines", "Power systems", "Control systems", "Power electronics"],
    suits: "You like physics and maths, and are curious about energy and machines.",
    careers: ["Power and energy companies", "Electric vehicles", "Core PSUs through GATE", "Automation", "Software roles"],
    admission: "The same exams as other B.Tech branches.",
  },
  {
    slug: "btech-mechanical", keywords: ["engineering", "technology"], name: "Mechanical Engineering", short: "ME", group: "Engineering", degree: "B.Tech / B.E.", years: "4 years", streams: ENGG, family: "Mechanical",
    about: "Designing and making machines, engines and manufactured products.",
    study: ["Engineering mechanics", "Thermodynamics", "Fluid mechanics", "Machine design", "Manufacturing"],
    suits: "You like taking things apart, physics, and seeing how things move.",
    careers: ["Automobile and aerospace", "Manufacturing and design", "Energy", "Core PSUs through GATE", "MBA or product roles"],
    admission: "The same exams as other B.Tech branches.",
  },
  {
    slug: "btech-civil", keywords: ["engineering", "technology"], name: "Civil Engineering", short: "CE", group: "Engineering", degree: "B.Tech / B.E.", years: "4 years", streams: ENGG, family: "Civil",
    about: "Planning and building roads, bridges, buildings, water systems and cities.",
    study: ["Structural analysis", "Geotechnical engineering", "Transportation", "Water resources", "Surveying and construction"],
    suits: "You want to see what you build, and like physics and drawing.",
    careers: ["Construction and infrastructure", "Government engineering services", "Urban planning", "Structural design", "Environmental engineering"],
    admission: "The same exams as other B.Tech branches.",
  },
  {
    slug: "btech-chemical", keywords: ["engineering", "technology"], name: "Chemical Engineering", short: "ChE", group: "Engineering", degree: "B.Tech / B.E.", years: "4 years", streams: ENGG, family: "Chemical",
    about: "Turning raw materials into fuels, medicines, plastics and food at industrial scale.",
    study: ["Process calculations", "Heat and mass transfer", "Reaction engineering", "Thermodynamics", "Process control"],
    suits: "You enjoy chemistry and maths together.",
    careers: ["Oil, gas and refining", "Pharma and specialty chemicals", "FMCG manufacturing", "Process consulting", "Research"],
    admission: "The same exams as other B.Tech branches.",
  },
  {
    slug: "btech-aerospace", keywords: ["engineering", "technology", "aeronautic"], name: "Aerospace Engineering", short: "AE", group: "Engineering", degree: "B.Tech / B.E.", years: "4 years", streams: ENGG, family: "Aerospace",
    about: "Aircraft, rockets and satellites: how they fly, how they are built and how they are controlled.",
    study: ["Aerodynamics", "Flight mechanics", "Aircraft structures", "Propulsion", "Space dynamics"],
    suits: "You love physics and maths and are fascinated by flight.",
    careers: ["ISRO, DRDO and HAL", "Aircraft maintenance and design", "Drones", "Defence", "Higher studies abroad"],
    admission: "Offered at fewer colleges: IITs, some NITs, and private universities such as VIT, SRM and Manipal.",
  },
  {
    slug: "btech-biotech", keywords: ["engineering", "technology", "biotech"], name: "Biotechnology", short: "Biotech", group: "Engineering", degree: "B.Tech", years: "4 years", streams: SCI, family: "Biotechnology",
    about: "Using living cells and molecules to make medicines, vaccines, food and fuels.",
    study: ["Cell and molecular biology", "Genetics", "Bioprocess engineering", "Biochemistry", "Bioinformatics"],
    suits: "You like biology but also want an engineering degree. PCB students can take it at many private universities.",
    careers: ["Pharma and vaccines", "Research labs", "Food technology", "Bioinformatics", "Higher studies"],
    admission: "JEE Main and JEE Advanced for IITs and NITs; VITEEE, SRMJEEE and MET accept PCB students for biotech.",
  },
  {
    slug: "barch", keywords: ["architecture"], name: "Architecture", short: "B.Arch", group: "Architecture and design", degree: "B.Arch", years: "5 years", streams: ENGG, family: "Architecture & Planning",
    about: "Designing buildings and spaces that are beautiful, safe and useful. Includes a lot of drawing and studio work.",
    study: ["Architectural design studio", "Building construction", "History of architecture", "Structures", "Urban design"],
    suits: "You enjoy drawing, design and maths.",
    careers: ["Architect (licensed by the Council of Architecture)", "Interior and landscape design", "Urban planning", "Real estate", "Design studios"],
    admission: "NATA, or JEE Main Paper 2 for NITs. IITs use JEE Advanced plus an aptitude test.",
  },
  {
    slug: "bdes", keywords: ["design", "fashion"], name: "Design", short: "B.Des", group: "Architecture and design", degree: "B.Des", years: "4 years", streams: ANY,
    about: "Fashion, product, communication and interaction design. Open to every stream.",
    study: ["Design fundamentals and drawing", "Materials and making", "Design research", "Specialisation studio", "Portfolio and internship"],
    suits: "You sketch, notice how things look and work, and like making.",
    careers: ["Fashion designer", "Product or UX designer", "Graphic and communication design", "Textiles", "Brand and retail"],
    admission: "NIFT's entrance test for NIFT campuses. Other design schools hold their own tests.",
  },
  {
    slug: "mbbs", keywords: ["medical", "medicine", "health sciences"], name: "Medicine (MBBS)", short: "MBBS", group: "Medicine and health", degree: "MBBS", years: "5.5 years with internship", streams: ["PCB", "PCMB"],
    about: "Training to become a doctor: how the body works, what goes wrong and how to treat it.",
    study: ["Anatomy, physiology and biochemistry", "Pathology and pharmacology", "Medicine, surgery and paediatrics", "Obstetrics and gynaecology", "One-year compulsory internship"],
    suits: "You are strong in biology, patient, and want to care for people.",
    careers: ["Doctor in hospitals or practice", "Specialisation through NEET PG", "Public health", "Medical research", "Government medical services"],
    admission: "Only through NEET UG, then MCC (all-India) or your state's counselling.",
  },
  {
    slug: "bds", keywords: ["dental"], name: "Dental Surgery (BDS)", short: "BDS", group: "Medicine and health", degree: "BDS", years: "5 years with internship", streams: ["PCB", "PCMB"],
    about: "Training to become a dentist.",
    study: ["Dental anatomy", "Oral pathology", "Prosthodontics", "Orthodontics", "Clinical practice and internship"],
    suits: "You like biology, precise work with your hands, and patients.",
    careers: ["Dentist", "Specialisation (MDS)", "Hospital dental departments", "Own clinic", "Teaching"],
    admission: "Only through NEET UG.",
  },
  {
    slug: "ayush", keywords: ["ayurved", "homoeo", "homeo", "unani", "siddha"], name: "AYUSH (BAMS, BHMS, BUMS, BSMS)", short: "AYUSH", group: "Medicine and health", degree: "BAMS / BHMS / BUMS / BSMS", years: "5.5 years with internship", streams: ["PCB", "PCMB"],
    about: "Ayurveda, Homoeopathy, Unani and Siddha medicine degrees, recognised by the Government of India.",
    study: ["Anatomy and physiology", "Traditional system texts", "Pharmacology of the system", "Clinical medicine", "Internship"],
    suits: "You want a medical career and are interested in traditional systems.",
    careers: ["Practitioner", "AYUSH hospitals", "Wellness industry", "Research", "Government AYUSH services"],
    admission: "Through NEET UG, then AACCC (all-India) or state counselling.",
  },
  {
    slug: "bpharm", keywords: ["pharma"], name: "Pharmacy", short: "B.Pharm", group: "Medicine and health", degree: "B.Pharm", years: "4 years", streams: SCI, family: "Biotechnology",
    about: "How medicines are discovered, made, tested and used safely.",
    study: ["Pharmaceutical chemistry", "Pharmacology", "Pharmaceutics", "Pharmacognosy", "Industrial training"],
    suits: "You like chemistry and biology, and are interested in medicines.",
    careers: ["Pharma manufacturing and QA", "Clinical research", "Drug regulation", "Hospital pharmacist", "Own pharmacy"],
    admission: "State tests such as MHT CET, KCET, EAPCET and WBJEE; also BITSAT and MET. Many colleges admit on Class 12 marks.",
  },
  {
    slug: "bsc-nursing", keywords: ["nursing"], name: "Nursing", short: "B.Sc Nursing", group: "Medicine and health", degree: "B.Sc Nursing", years: "4 years", streams: ["PCB", "PCMB"],
    about: "Professional nursing: patient care, community health and hospital practice.",
    study: ["Anatomy and physiology", "Nursing foundations", "Medical-surgical nursing", "Community health", "Clinical postings"],
    suits: "You are caring, calm under pressure and good at biology.",
    careers: ["Hospital nurse", "Nursing abroad (high demand)", "Community health", "Teaching", "Military nursing"],
    admission: "Some institutions use NEET UG; many states and universities hold their own tests or use Class 12 marks.",
  },
  {
    slug: "bsc", keywords: ["science"], name: "B.Sc (Physics, Chemistry, Maths, Biology…)", short: "B.Sc", group: "Science and computing", degree: "B.Sc", years: "3 or 4 years", streams: SCI,
    about: "Deep study of one or two science subjects. The usual path to research, teaching or a master's.",
    study: ["Core subject (e.g. Physics)", "Allied subject", "Lab work", "Maths and statistics", "Electives and a project"],
    suits: "You love one science subject and may want to research or teach.",
    careers: ["M.Sc and research", "Teaching", "Data and analytics", "Government exams", "Industry labs"],
    admission: "CUET UG for central universities; many colleges admit on Class 12 marks.",
  },
  {
    slug: "bca", keywords: ["computer", "information technology"], name: "Computer Applications", short: "BCA", group: "Science and computing", degree: "BCA", years: "3 years", streams: ANY, family: "Computer Science",
    about: "Programming and software for students who want a computing career without B.Tech. Many colleges accept Commerce and Arts students with Maths.",
    study: ["Programming (C, Java, Python)", "Databases", "Web development", "Data structures", "Project"],
    suits: "You want to work in software and like practical building.",
    careers: ["Software developer", "MCA for further study", "IT support and testing", "Web developer", "Data analyst"],
    admission: "CUET UG at central universities; many colleges admit on Class 12 marks.",
  },
  {
    slug: "bcom", keywords: ["commerce"], name: "Commerce", short: "B.Com", group: "Commerce and management", degree: "B.Com", years: "3 years", streams: ["Commerce", "PCM", "PCMB", "Arts", "Vocational"],
    about: "Accounting, finance, taxation and business law. Often taken alongside CA, CS or CMA.",
    study: ["Financial accounting", "Business law", "Income tax", "Economics", "Corporate accounting"],
    suits: "You like numbers and want to work in finance or accounts.",
    careers: ["Accountant", "Chartered Accountant (with CA)", "Banking and finance", "Tax consultant", "MBA"],
    admission: "CUET UG for central universities such as Delhi University; many colleges admit on Class 12 marks.",
  },
  {
    slug: "bba", keywords: ["management", "business"], name: "Business Administration", short: "BBA", group: "Commerce and management", degree: "BBA / IPM", years: "3 years (5 for IPM)", streams: ANY,
    about: "How businesses run: marketing, finance, people and operations. IIMs offer a 5-year integrated version.",
    study: ["Principles of management", "Marketing", "Financial accounting", "Organisational behaviour", "Business analytics"],
    suits: "You like leading, organising and understanding how companies make money.",
    careers: ["Management trainee", "Sales and marketing", "MBA", "Startups", "Family business"],
    admission: "IPMAT for the IIM integrated programme; CUET UG for central universities; many colleges hold their own tests or use Class 12 marks.",
  },
  {
    slug: "ballb", keywords: ["law", "legal"], name: "Law (5-year integrated)", short: "BA LLB", group: "Law", degree: "BA LLB / BBA LLB", years: "5 years", streams: ANY,
    about: "An integrated law degree straight after Class 12. Combines a BA or BBA with law.",
    study: ["Constitutional law", "Contracts and torts", "Criminal law", "Corporate law", "Moot court and internships"],
    suits: "You enjoy reading, arguing a case and current affairs.",
    careers: ["Advocate", "Corporate lawyer", "Judicial services", "Legal policy", "In-house counsel"],
    admission: "CLAT for the National Law Universities; other universities hold their own tests or use CUET UG.",
  },
  {
    slug: "ba", keywords: ["arts", "humanities"], name: "BA (Economics, Psychology, English…)", short: "BA", group: "Arts and humanities", degree: "BA", years: "3 or 4 years", streams: ANY,
    about: "Economics, psychology, political science, history, English and more. The base for civil services, law, media and research.",
    study: ["Main subject (e.g. Economics)", "Second subject", "Research methods", "Languages", "Electives"],
    suits: "You enjoy reading, writing and understanding people and society.",
    careers: ["Civil services (UPSC after graduation)", "Journalism and media", "Teaching and research", "Policy and NGOs", "MBA or law"],
    admission: "CUET UG for central universities; many colleges admit on Class 12 marks.",
  },
  {
    slug: "bsc-hha", keywords: ["hotel", "hospitality", "catering"], name: "Hotel Management", short: "B.Sc HHA", group: "Hospitality", degree: "B.Sc Hospitality and Hotel Administration", years: "3 years", streams: ANY,
    about: "Running hotels, restaurants and hospitality businesses, with lots of practical training.",
    study: ["Food production", "Front office", "Housekeeping", "Hospitality accounting", "Industrial training"],
    suits: "You enjoy people, food and service, and like a hands-on course.",
    careers: ["Hotel operations", "Chef", "Airlines and cruise lines", "Events", "Own restaurant"],
    admission: "NCHM JEE for the Institutes of Hotel Management; private colleges hold their own tests.",
  },
  {
    slug: "bsc-agri", keywords: ["agricultur", "horticultur"], name: "Agriculture", short: "B.Sc Agri", group: "Science and computing", degree: "B.Sc (Hons) Agriculture", years: "4 years", streams: SCI,
    about: "Crops, soil, plant protection and farm management, with field work every year. Leads to agriculture officer and agribusiness roles.",
    study: ["Agronomy and soil science", "Plant breeding and genetics", "Entomology and plant pathology", "Agricultural economics", "Rural work experience"],
    suits: "You like biology or chemistry and want practical, outdoor work.",
    careers: ["Agriculture officer (state services)", "Agribusiness and seed companies", "Banks (agricultural loans)", "Research through ICAR", "Food processing"],
    admission: "State tests such as MHT CET, KCET and the EAPCETs; ICAR's all-India seats through CUET UG.",
  },
  {
    slug: "bvsc", keywords: ["veterinary", "animal science"], name: "Veterinary Science", short: "B.V.Sc", group: "Medicine and health", degree: "B.V.Sc & A.H.", years: "5.5 years with internship", streams: ["PCB", "PCMB"],
    about: "Training to become a veterinary doctor: animal health, surgery and livestock management.",
    study: ["Veterinary anatomy and physiology", "Animal nutrition", "Veterinary medicine and surgery", "Livestock production", "Clinical internship"],
    suits: "You like biology and animals, and want a medical career.",
    careers: ["Veterinary doctor", "State animal husbandry services", "Dairy and poultry industry", "Wildlife and zoos", "Research"],
    admission: "15% of seats through NEET UG (Veterinary Council of India counselling); the rest through state processes, many also using NEET.",
  },
  {
    slug: "bpt", keywords: ["physiotherapy", "paramedical", "allied health"], name: "Physiotherapy", short: "BPT", group: "Medicine and health", degree: "Bachelor of Physiotherapy", years: "4.5 years with internship", streams: ["PCB", "PCMB"],
    about: "Treating movement problems after injury, surgery or illness through exercise and physical therapy.",
    study: ["Anatomy and physiology", "Exercise therapy", "Electrotherapy", "Orthopaedic and neuro physiotherapy", "Clinical internship"],
    suits: "You like biology, people and hands-on care.",
    careers: ["Hospital physiotherapist", "Sports teams and fitness", "Own clinic", "Rehabilitation centres", "Abroad (with licensing)"],
    admission: "University or state tests, NEET UG at some institutions, and Class 12 marks at many colleges.",
  },
  {
    slug: "bsc-ds", keywords: ["data science", "statistics", "computer"], name: "Data Science", short: "B.Sc DS", group: "Science and computing", degree: "B.Sc / BS Data Science", years: "3 or 4 years", streams: ["PCM", "PCMB", "Commerce", "Vocational"],
    about: "Statistics, programming and machine learning to find patterns in data. Needs Maths in Class 12.",
    study: ["Statistics and probability", "Python programming", "Databases", "Machine learning", "Projects with real data"],
    suits: "You like maths and computers and enjoy puzzles with numbers.",
    careers: ["Data analyst", "Data scientist", "Business analyst", "Higher studies", "Research"],
    admission: "CUET UG at central universities; many universities admit on Class 12 marks with Maths.",
  },
  {
    slug: "bjmc", keywords: ["journalism", "mass communication", "media"], name: "Journalism and Mass Communication", short: "BJMC", group: "Arts and humanities", degree: "BJMC / BA Journalism", years: "3 years", streams: ANY,
    about: "Reporting, writing, video, advertising and digital media.",
    study: ["Reporting and editing", "Media law and ethics", "Photography and video", "Advertising and PR", "Digital media and internship"],
    suits: "You enjoy writing, current affairs and telling stories.",
    careers: ["Journalist", "Content and social media", "Advertising and PR", "Film and TV production", "Corporate communication"],
    admission: "CUET UG at central universities; many institutes hold their own tests or use Class 12 marks.",
  },
  {
    slug: "bsc-psych", keywords: ["psychology"], name: "Psychology", short: "Psychology", group: "Arts and humanities", degree: "BA / B.Sc Psychology", years: "3 or 4 years", streams: ANY,
    about: "How people think, feel and behave, and how to help them. A master's is needed to practise as a psychologist.",
    study: ["General and developmental psychology", "Research methods and statistics", "Social psychology", "Abnormal psychology", "Practicals and fieldwork"],
    suits: "You are curious about people and a good listener.",
    careers: ["Counselling (after a master's)", "HR and organisational roles", "Research", "Social work", "Clinical psychology (after M.Phil or a licence)"],
    admission: "CUET UG at central universities; many colleges admit on Class 12 marks.",
  },
  {
    slug: "bfa", keywords: ["fine arts", "art", "painting"], name: "Fine Arts", short: "BFA", group: "Architecture and design", degree: "Bachelor of Fine Arts", years: "4 years", streams: ANY,
    about: "Painting, sculpture, applied art and printmaking, with a strong studio focus.",
    study: ["Drawing and painting", "Sculpture", "Applied art and graphic design", "Art history", "Portfolio"],
    suits: "You draw or make art and want to build on it professionally.",
    careers: ["Artist", "Illustrator", "Graphic designer", "Art teacher", "Animation and gaming"],
    admission: "Most art colleges hold their own aptitude test with a portfolio review.",
  },
  {
    slug: "diploma", keywords: ["polytechnic", "diploma"], name: "Polytechnic Diploma", short: "Diploma", group: "Engineering", degree: "Diploma in Engineering", years: "3 years (2 after Class 12 in some states)", streams: ANY,
    about: "Practical engineering training at a polytechnic. Diploma holders can join B.Tech directly in the second year (lateral entry).",
    study: ["Workshop practice", "Engineering drawing", "Branch subjects (civil, mechanical, electrical, computer)", "Industrial training", "Project"],
    suits: "You want hands-on technical skills and an early job, with the option to continue to B.Tech.",
    careers: ["Junior engineer and technician", "Government junior engineer posts", "Lateral entry to B.Tech", "Own workshop or service business", "Railways and PSUs"],
    admission: "State polytechnic entrance tests or Class 10/12 marks, through the state's technical education board.",
  },
];

export const courseBySlug = (slug: string) => COURSES.find((c) => c.slug === slug);
export const coursesFor = (stream: Stream | null | undefined) => (stream ? COURSES.filter((c) => c.streams.includes(stream)) : COURSES);
export const COURSE_GROUPS: CourseGroup[] = ["Engineering", "Architecture and design", "Medicine and health", "Science and computing", "Commerce and management", "Law", "Arts and humanities", "Hospitality"];

/** JoSAA branch families for a set of courses (used for chance checks and college filters). */
export function familiesFor(slugs: string[]): BranchFamily[] {
  const out = new Set<BranchFamily>();
  for (const s of slugs) {
    const f = courseBySlug(s)?.family;
    if (f) out.add(f);
  }
  return [...out];
}
