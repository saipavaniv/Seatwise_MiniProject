/**
 * Demo mode: a complete sample marketplace for showing Seatwise to people, kept apart from real data.
 *
 *   npm run demo:on                               500 sample students, 20 sample colleges with credits, offers, consents and unlocks
 *   npm run demo:on -- --college you@x.com        also makes that (signed-in once) account an admissions officer of
 *                                                 "Seatwise Demo University (sample)", with 100 extra credits
 *   npm run demo:on -- --student you@gmail.com    lets the demo colleges see that (onboarded) student account and
 *                                                 sends it two sample shortlists, so you can show the student side
 *   npm run demo:off                              deletes every demo row; real data is untouched
 *
 * Running demo:on again rebuilds the demo from scratch (it is deterministic) and keeps earlier --college/--student links.
 *
 * Isolation rules:
 *   - every sample row is flagged isDemo (users, colleges) or hangs off one (offers, consents, ledger, payments cascade);
 *   - real colleges never see demo students; demo colleges see only demo students and attached guests;
 *   - demo emails use the reserved .invalid domain, so nothing can ever be sent to them;
 *   - demo payments use provider "demo" and never count as Razorpay revenue; the acceptance model ignores demo offers.
 */
import { db } from "./client";
import type { Prisma } from "../lib/generated/prisma/client";
import { seatwiseScore } from "../lib/score";
import { COURSES, courseBySlug, familiesFor, type Stream } from "../lib/courses";
import { checkAboutMe } from "../lib/about";

const N_STUDENTS = 500;
const DAY = 86_400_000;
const NOW = Date.now();

// ───────────────────────────── deterministic randomness, so the demo is the same every time
let seed = 20270101;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
const weighted = <T,>(xs: readonly (readonly [T, number])[]) => {
  const t = xs.reduce((a, [, w]) => a + w, 0);
  let r = rnd() * t;
  for (const [x, w] of xs) if ((r -= w) <= 0) return x;
  return xs[0]![0];
};
const normal = (mu: number, sd: number) => mu + sd * Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd());
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const ago = (days: number) => new Date(NOW - days * DAY - Math.floor(rnd() * 8) * 3_600_000);
const pad = (n: number, w = 3) => String(n).padStart(w, "0");
const receipt = (d: Date, i: number) => `SW-${d.getFullYear()}${pad(d.getMonth() + 1, 2)}-D${pad(i, 5)}`;

// ───────────────────────────── the sample population
const FIRST = ["Aarav", "Ananya", "Vihaan", "Diya", "Arjun", "Ishita", "Kabir", "Meera", "Rohan", "Saanvi", "Aditya", "Kavya", "Nikhil", "Pooja", "Rahul", "Sneha", "Siddharth", "Tanvi", "Yash", "Zoya", "Harsh", "Lakshmi", "Manav", "Nandini", "Omkar", "Priya", "Rehan", "Shreya", "Tarun", "Varsha", "Farhan", "Gauri", "Imran", "Jyoti", "Karthik", "Lavanya", "Mohit", "Neha", "Pranav", "Riya", "Sahil", "Bhavana", "Deepak", "Esha", "Gokul", "Hina", "Jatin", "Keerthana"];
const LAST = ["Sharma", "Patel", "Reddy", "Iyer", "Khan", "Das", "Nair", "Singh", "Gupta", "Joshi", "Menon", "Rao", "Mukherjee", "Kulkarni", "Verma", "Pillai", "Banerjee", "Chauhan", "Desai", "Fernandes", "Yadav", "Hegde", "Bose", "Naidu"];
const STATES = [["Maharashtra", 14], ["Uttar Pradesh", 12], ["Karnataka", 9], ["Tamil Nadu", 9], ["Telangana", 8], ["Andhra Pradesh", 7], ["Rajasthan", 7], ["Bihar", 6], ["West Bengal", 6], ["Kerala", 5], ["Delhi", 5], ["Gujarat", 5], ["Madhya Pradesh", 4], ["Haryana", 3]] as const;
const STATE_EXAM: Record<string, string> = { Maharashtra: "mht-cet", Karnataka: "kcet", Telangana: "tg-eapcet", "Andhra Pradesh": "ap-eapcet", "West Bengal": "wbjee", Kerala: "keam" };
const STATE_ONLY = new Set(Object.values(STATE_EXAM));
const CATS = [["OPEN", 45], ["OBC-NCL", 27], ["SC", 12], ["EWS", 10], ["ST", 6]] as const;
const STREAM_MIX = [["PCM", 38], ["PCB", 22], ["PCMB", 5], ["Commerce", 18], ["Arts", 12], ["Vocational", 5]] as const;
const MAIN_COURSE: Record<Stream, readonly (readonly [string, number])[]> = {
  PCM: [["btech-cse", 30], ["btech-ece", 12], ["btech-mechanical", 8], ["btech-electrical", 6], ["btech-civil", 5], ["bsc-ds", 6], ["bca", 8], ["barch", 4], ["bsc", 6], ["bba", 5], ["bdes", 3], ["diploma", 3], ["btech-aerospace", 2], ["btech-chemical", 2]],
  PCB: [["mbbs", 30], ["bds", 8], ["bpharm", 10], ["bsc-nursing", 10], ["ayush", 8], ["bpt", 7], ["bvsc", 4], ["bsc-agri", 6], ["bsc", 8], ["bsc-psych", 5], ["btech-biotech", 4]],
  PCMB: [["mbbs", 15], ["btech-biotech", 15], ["btech-cse", 15], ["bpharm", 10], ["bsc", 10], ["bsc-agri", 5], ["bsc-ds", 5]],
  Commerce: [["bcom", 30], ["bba", 25], ["ballb", 10], ["bsc-ds", 6], ["bca", 8], ["bjmc", 6], ["ba", 8], ["bsc-hha", 4], ["bdes", 3]],
  Arts: [["ba", 25], ["ballb", 15], ["bjmc", 12], ["bsc-psych", 12], ["bdes", 8], ["bfa", 8], ["bba", 8], ["bsc-hha", 6]],
  Vocational: [["diploma", 30], ["bsc-hha", 20], ["bca", 15], ["bdes", 10], ["bba", 10], ["bcom", 10], ["bfa", 5]],
};
// Short notes in a student's own voice. None contain contact details, so all pass checkAboutMe.
const ABOUT: Record<string, string[]> = {
  any: [
    "First in my family to go to college. I want a place with good teachers and a hostel close to home.",
    "I learn best by doing. Looking for a college with labs, projects and a friendly senior network.",
    "My board marks were lower than I hoped because I was unwell in February. My unit tests were much stronger.",
    "I need a scholarship to study outside my state. Happy to work hard for it.",
    "I play state-level football and want a campus where I can keep playing.",
    "Quiet, curious and consistent. I would like small classes and mentors who answer questions.",
  ],
  Engineering: ["I have been building small Arduino projects since Class 9 and want to study electronics properly.", "I like coding contests and taught myself Python. I want strong placements and a coding club.", "Interested in robotics and renewable energy. I want to build things that help farmers."],
  "Medicine and health": ["I want to become a doctor and work in rural health. I volunteer at a clinic on weekends.", "Biology is my favourite subject. If not MBBS, I would happily do nursing or physiotherapy.", "I care about patients more than prestige. I want good clinical exposure from the first year."],
  "Commerce and management": ["I help in my family shop and enjoy accounts. Planning to do CA alongside B.Com.", "I want to start my own business one day. Looking for a BBA with real internships.", "Good with numbers and people. Interested in finance and marketing."],
  Law: ["I won two inter-school debate competitions and want to study constitutional law.", "Interested in law because I want to help people understand their rights."],
  "Arts and humanities": ["I write for my school magazine and want to study journalism.", "Psychology fascinates me. I want to become a counsellor for teenagers.", "I love history and economics and want a liberal arts course with good libraries."],
  "Architecture and design": ["I sketch every day and have a small portfolio of posters and product ideas.", "I want to design spaces that are beautiful and cheap to build."],
  "Science and computing": ["I enjoy data and statistics more than pure coding. Looking at data science courses.", "I want to do research in physics, so a strong B.Sc with good labs matters most."],
  Hospitality: ["I love cooking and hosting people. Hotel management feels like the right fit."],
};

// ───────────────────────────── ten sample colleges across fields, states and ownership types
type Prog = [course: string, branch: string, degree: string, years: number, fee: number, seats: number];
const COLLEGES: { code: string; slug: string; name: string; state: string; city: string; ownership: string; category: string; est: number; packs: (keyof typeof PACK)[]; progs: Prog[] }[] = [
  { code: "DEMO-0001", slug: "seatwise-demo-university", name: "Seatwise Demo University (sample)", state: "Karnataka", city: "Bengaluru", ownership: "private", category: "University", est: 2000, packs: ["season", "growth"],
    progs: [["btech-cse", "Computer Science and Engineering", "B.Tech", 4, 350000, 180], ["btech-ece", "Electronics and Communication Engineering", "B.Tech", 4, 300000, 120], ["bba", "Bachelor of Business Administration", "BBA", 3, 200000, 90], ["bdes", "Bachelor of Design", "B.Des", 4, 280000, 60], ["bca", "Bachelor of Computer Applications", "BCA", 3, 150000, 90]] },
  { code: "DEMO-0002", slug: "deccan-institute-of-technology-sample", name: "Deccan Institute of Technology (sample)", state: "Telangana", city: "Hyderabad", ownership: "private", category: "College", est: 1998, packs: ["season"],
    progs: [["btech-cse", "Computer Science and Engineering", "B.Tech", 4, 220000, 240], ["btech-ece", "Electronics and Communication Engineering", "B.Tech", 4, 180000, 120], ["btech-mechanical", "Mechanical Engineering", "B.Tech", 4, 150000, 60], ["btech-civil", "Civil Engineering", "B.Tech", 4, 140000, 60], ["bsc-ds", "B.Sc Data Science", "B.Sc", 3, 120000, 60]] },
  { code: "DEMO-0003", slug: "kaveri-medical-college-sample", name: "Kaveri Medical College (sample)", state: "Karnataka", city: "Mysuru", ownership: "private", category: "College", est: 1985, packs: ["growth", "growth"],
    progs: [["mbbs", "Bachelor of Medicine and Bachelor of Surgery", "MBBS", 5, 1200000, 150], ["bds", "Bachelor of Dental Surgery", "BDS", 5, 600000, 60], ["bpharm", "Bachelor of Pharmacy", "B.Pharm", 4, 150000, 60], ["bsc-nursing", "B.Sc Nursing", "B.Sc", 4, 120000, 100], ["bpt", "Bachelor of Physiotherapy", "BPT", 4, 110000, 40]] },
  { code: "DEMO-0004", slug: "ganga-school-of-commerce-sample", name: "Ganga School of Commerce and Management (sample)", state: "Uttar Pradesh", city: "Lucknow", ownership: "private", category: "College", est: 2006, packs: ["growth"],
    progs: [["bcom", "Bachelor of Commerce (Honours)", "B.Com", 3, 80000, 180], ["bba", "Bachelor of Business Administration", "BBA", 3, 110000, 120], ["ba", "BA Economics", "BA", 3, 60000, 60], ["bjmc", "Bachelor of Journalism and Mass Communication", "BJMC", 3, 90000, 40]] },
  { code: "DEMO-0005", slug: "western-ghats-law-school-sample", name: "Western Ghats Law School (sample)", state: "Maharashtra", city: "Pune", ownership: "private", category: "College", est: 2004, packs: ["starter", "growth"],
    progs: [["ballb", "BA LLB (Honours)", "BA LLB", 5, 250000, 120], ["ballb", "BBA LLB (Honours)", "BBA LLB", 5, 270000, 60]] },
  { code: "DEMO-0006", slug: "coromandel-arts-and-science-college-sample", name: "Coromandel Arts and Science College (sample)", state: "Tamil Nadu", city: "Chennai", ownership: "aided", category: "College", est: 1962, packs: ["starter", "starter"],
    progs: [["ba", "BA English", "BA", 3, 25000, 70], ["bsc", "B.Sc Physics", "B.Sc", 3, 30000, 50], ["bsc-psych", "B.Sc Psychology", "B.Sc", 3, 40000, 50], ["bjmc", "BA Journalism", "BA", 3, 35000, 40], ["bca", "Bachelor of Computer Applications", "BCA", 3, 45000, 60]] },
  { code: "DEMO-0007", slug: "malabar-institute-of-health-sciences-sample", name: "Malabar Institute of Health Sciences (sample)", state: "Kerala", city: "Kochi", ownership: "private", category: "College", est: 1995, packs: ["growth"],
    progs: [["bsc-nursing", "B.Sc Nursing", "B.Sc", 4, 130000, 100], ["bpt", "Bachelor of Physiotherapy", "BPT", 4, 120000, 40], ["bpharm", "Bachelor of Pharmacy", "B.Pharm", 4, 140000, 60], ["ayush", "Bachelor of Ayurvedic Medicine and Surgery", "BAMS", 5, 250000, 60]] },
  { code: "DEMO-0008", slug: "thar-institute-of-design-sample", name: "Thar Institute of Design (sample)", state: "Rajasthan", city: "Jaipur", ownership: "private", category: "Standalone institution", est: 2010, packs: ["starter", "growth"],
    progs: [["bdes", "Bachelor of Design (Communication)", "B.Des", 4, 300000, 60], ["bfa", "Bachelor of Fine Arts", "BFA", 4, 120000, 40], ["barch", "Bachelor of Architecture", "B.Arch", 5, 220000, 40]] },
  { code: "DEMO-0009", slug: "narmada-agricultural-university-sample", name: "Narmada Agricultural University (sample)", state: "Madhya Pradesh", city: "Bhopal", ownership: "government", category: "University", est: 1964, packs: ["starter"],
    progs: [["bsc-agri", "B.Sc (Honours) Agriculture", "B.Sc", 4, 45000, 120], ["bvsc", "B.V.Sc & Animal Husbandry", "B.V.Sc", 5, 60000, 60], ["btech-biotech", "B.Tech Biotechnology", "B.Tech", 4, 70000, 40]] },
  { code: "DEMO-0010", slug: "hooghly-hotel-management-institute-sample", name: "Hooghly Hotel Management Institute (sample)", state: "West Bengal", city: "Kolkata", ownership: "private", category: "Standalone institution", est: 2002, packs: ["starter", "starter"],
    progs: [["bsc-hha", "B.Sc Hospitality and Hotel Administration", "B.Sc", 3, 140000, 90], ["bba", "BBA Tourism and Travel", "BBA", 3, 100000, 40], ["diploma", "Diploma in Food Production", "Diploma", 2, 60000, 40]] },
  { code: "DEMO-0011", slug: "sabarmati-institute-of-engineering-sample", name: "Sabarmati Institute of Engineering (sample)", state: "Gujarat", city: "Ahmedabad", ownership: "private", category: "College", est: 1999, packs: ["growth", "starter"],
    progs: [["btech-cse", "Computer Science and Engineering", "B.Tech", 4, 190000, 180], ["btech-aerospace", "Aerospace Engineering", "B.Tech", 4, 240000, 40], ["btech-chemical", "Chemical Engineering", "B.Tech", 4, 160000, 60], ["btech-electrical", "Electrical Engineering", "B.Tech", 4, 160000, 60]] },
  { code: "DEMO-0012", slug: "capital-city-university-sample", name: "Capital City University (sample)", state: "Delhi", city: "New Delhi", ownership: "government", category: "University", est: 1958, packs: ["starter"],
    progs: [["bcom", "Bachelor of Commerce (Honours)", "B.Com", 3, 20000, 240], ["ba", "BA Political Science", "BA", 3, 15000, 120], ["ballb", "BA LLB (Honours)", "BA LLB", 5, 40000, 80], ["bjmc", "BA Journalism", "BA", 3, 30000, 60], ["bsc-psych", "BA Psychology", "BA", 3, 18000, 60]] },
  { code: "DEMO-0013", slug: "ganga-sone-engineering-college-sample", name: "Ganga-Sone Engineering College (sample)", state: "Bihar", city: "Patna", ownership: "government", category: "College", est: 1972, packs: ["starter"],
    progs: [["btech-civil", "Civil Engineering", "B.Tech", 4, 30000, 120], ["btech-mechanical", "Mechanical Engineering", "B.Tech", 4, 30000, 120], ["btech-cse", "Computer Science and Engineering", "B.Tech", 4, 35000, 90], ["diploma", "Diploma in Electrical Engineering", "Diploma", 3, 12000, 60]] },
  { code: "DEMO-0014", slug: "northstar-university-gurugram-sample", name: "Northstar University Gurugram (sample)", state: "Haryana", city: "Gurugram", ownership: "private", category: "University", est: 2012, packs: ["season"],
    progs: [["btech-cse", "Computer Science and Engineering (AI)", "B.Tech", 4, 420000, 240], ["bba", "BBA (Business Analytics)", "BBA", 3, 320000, 120], ["ballb", "BBA LLB (Honours)", "BBA LLB", 5, 380000, 60], ["bdes", "Bachelor of Design (UX)", "B.Des", 4, 360000, 60], ["bsc-ds", "B.Sc Data Science", "B.Sc", 3, 260000, 60]] },
  { code: "DEMO-0015", slug: "seabreeze-college-of-pharmacy-sample", name: "Seabreeze College of Pharmacy and Nursing (sample)", state: "Andhra Pradesh", city: "Visakhapatnam", ownership: "private", category: "College", est: 2003, packs: ["growth"],
    progs: [["bpharm", "Bachelor of Pharmacy", "B.Pharm", 4, 95000, 100], ["bsc-nursing", "B.Sc Nursing", "B.Sc", 4, 85000, 60], ["bpt", "Bachelor of Physiotherapy", "BPT", 4, 90000, 40]] },
  { code: "DEMO-0016", slug: "nilgiri-college-of-technology-sample", name: "Nilgiri College of Technology (sample)", state: "Tamil Nadu", city: "Coimbatore", ownership: "aided", category: "College", est: 1968, packs: ["growth", "growth"],
    progs: [["btech-ece", "Electronics and Communication Engineering", "B.E.", 4, 75000, 120], ["btech-mechanical", "Mechanical Engineering", "B.E.", 4, 70000, 120], ["btech-cse", "Computer Science and Engineering", "B.E.", 4, 85000, 180], ["bsc", "B.Sc Mathematics", "B.Sc", 3, 30000, 60]] },
  { code: "DEMO-0017", slug: "harbourline-college-of-arts-and-commerce-sample", name: "Harbourline College of Arts and Commerce (sample)", state: "Maharashtra", city: "Mumbai", ownership: "aided", category: "College", est: 1961, packs: ["starter", "growth"],
    progs: [["bcom", "Bachelor of Commerce", "B.Com", 3, 25000, 360], ["bba", "Bachelor of Management Studies", "BMS", 3, 60000, 120], ["bjmc", "Bachelor of Mass Media", "BMM", 3, 55000, 60], ["bsc-psych", "BA Psychology", "BA", 3, 22000, 60]] },
  { code: "DEMO-0018", slug: "kashi-university-sample", name: "Kashi University of Sciences (sample)", state: "Uttar Pradesh", city: "Varanasi", ownership: "government", category: "University", est: 1950, packs: ["starter", "starter"],
    progs: [["bsc", "B.Sc Physics", "B.Sc", 3, 9000, 120], ["bsc-agri", "B.Sc (Honours) Agriculture", "B.Sc", 4, 15000, 80], ["ayush", "Bachelor of Ayurvedic Medicine and Surgery", "BAMS", 5, 45000, 60], ["ba", "BA Economics", "BA", 3, 8000, 160]] },
  { code: "DEMO-0019", slug: "aravali-medical-college-sample", name: "Aravali Hills Medical College (sample)", state: "Rajasthan", city: "Udaipur", ownership: "private", category: "College", est: 2008, packs: ["season"],
    progs: [["mbbs", "Bachelor of Medicine and Bachelor of Surgery", "MBBS", 5, 1500000, 150], ["bds", "Bachelor of Dental Surgery", "BDS", 5, 550000, 50], ["bsc-nursing", "B.Sc Nursing", "B.Sc", 4, 110000, 60]] },
  { code: "DEMO-0020", slug: "anantha-institute-of-computing-sample", name: "Anantha Institute of Computing (sample)", state: "Kerala", city: "Thiruvananthapuram", ownership: "government", category: "Standalone institution", est: 1991, packs: ["growth"],
    progs: [["btech-cse", "Computer Science and Engineering", "B.Tech", 4, 45000, 120], ["bsc-ds", "B.Sc Data Science", "B.Sc", 3, 25000, 60], ["bca", "Bachelor of Computer Applications", "BCA", 3, 20000, 60], ["btech-ece", "Electronics and Communication Engineering", "B.Tech", 4, 45000, 60]] },
];
// Same packs and prices as lib/credits.ts (kept inline so this script does not import server-only code).
const PACK = { starter: { credits: 5, paise: 100_000 }, growth: { credits: 25, paise: 450_000 }, season: { credits: 100, paise: 1_500_000 } } as const;

// The "true" behaviour the demo students follow when answering offers. The acceptance model on the desk is
// trained on these answers, so a presenter can show it learning branch match, home state and scholarships.
const trueAccept = (o: { branchMatch: boolean; home: boolean; scholarship: number; overBudget: number; invite: boolean }) =>
  sigmoid(-0.9 + 1.4 * +o.branchMatch + 0.7 * +o.home + 0.9 * (o.scholarship / 1e5) - 0.8 * (o.overBudget / 1e5) + (o.invite ? 0.4 : 0));

function argValue(flag: string) {
  const i = process.argv.indexOf(flag);
  return i > 0 ? process.argv[i + 1] ?? null : null;
}

// ───────────────────────────── demo:off
async function cleanup() {
  const insts = await db.institution.findMany({ where: { isDemo: true }, include: { members: { include: { user: { select: { isDemo: true } } } } } });
  const realMembers = insts.flatMap((i) => i.members.filter((m) => !m.user.isDemo).map((m) => m.userId));
  const guests = await db.user.findMany({ where: { demoGuest: true }, select: { id: true } });
  // Offers, consents, unlocks, messages, ratings, ledger rows, payments and saves hang off the demo colleges and cascade.
  await db.institution.deleteMany({ where: { isDemo: true } });
  const users = await db.user.deleteMany({ where: { isDemo: true } });
  await db.intentEvent.deleteMany({ where: { anonymousId: { startsWith: "demo-" } } });
  // Real accounts that were attached to the demo go back to how they were.
  for (const id of new Set(realMembers)) if ((await db.institutionMember.count({ where: { userId: id } })) === 0) await db.user.update({ where: { id }, data: { role: null } });
  await db.notification.deleteMany({ where: { userId: { in: guests.map((g) => g.id) }, body: { contains: "(sample)" } } });
  await db.user.updateMany({ where: { demoGuest: true }, data: { demoGuest: false } });
  return { colleges: insts.length, users: users.count, realMembers: [...new Set(realMembers)], guests: guests.map((g) => g.id) };
}

async function off() {
  const r = await cleanup();
  console.log(`Demo is off. Removed ${r.colleges} sample colleges and ${r.users} sample accounts, with all their offers, consents, credits and payments. Real data is untouched.`);
}

// ───────────────────────────── demo:on
async function on() {
  const t0 = Date.now();
  const prev = await cleanup(); // rebuild from scratch; remember who was attached before
  const exams = await db.exam.findMany({ select: { id: true, name: true, scoreKind: true, scoreMax: true, streams: true, courses: true } });
  const examById = new Map(exams.map((e) => [e.id, e]));
  if (!exams.length) throw new Error("No exams in the database. Run `npm run db:seed` first.");

  // Colleges, programmes and a sample admissions officer each.
  const colleges = [];
  for (const [ci, c] of COLLEGES.entries()) {
    const inst = await db.institution.create({
      data: { aisheCode: c.code, slug: c.slug, name: c.name, category: c.category, state: c.state, city: c.city, ownership: c.ownership, isDemo: true, onSeatwise: true, yearEstablished: c.est },
    });
    const progs = c.progs.map(([course, branch, , , fee], pi) => ({ id: `demo-prog-${ci + 1}-${pi + 1}`, course, branch, fee }));
    await db.programme.createMany({
      data: c.progs.map(([, branch, degree, years, fee, seats], pi) => ({ id: progs[pi]!.id, institutionId: inst.id, name: branch, branch, degreeShort: degree, durationYears: years, source: "institution", annualFeeInr: fee, seats, updatedByInstAt: ago(40) })),
    });
    const staff = await db.user.create({ data: { id: `demo-staff-${pad(ci + 1, 2)}`, name: `Admissions Office, ${c.name.replace(" (sample)", "")}`, email: `admissions.${pad(ci + 1, 2)}@seatwise-demo.invalid`, role: "institution", isDemo: true } });
    await db.institutionMember.create({ data: { userId: staff.id, institutionId: inst.id, designation: "Admissions officer (sample)", officialEmail: staff.email!, status: "APPROVED", decidedAt: ago(45), note: "Demo account" } });
    colleges.push({ ...c, id: inst.id, staffId: staff.id, progs, courses: new Set(c.progs.map((p) => p[0])) });
  }

  // Students.
  type S = { id: string; stream: Stream; homeState: string; courses: string[]; budget: number | null; about: string | null; class12: number };
  const students: S[] = [];
  const users: Prisma.UserCreateManyInput[] = [], profiles: Prisma.StudentProfileCreateManyInput[] = [], studentExams: Prisma.StudentExamCreateManyInput[] = [];
  for (let k = 0; k < N_STUDENTS; k++) {
    const id = `demo-stu-${pad(k + 1)}`;
    const stream = weighted(STREAM_MIX) as Stream;
    const homeState = weighted(STATES);
    const appearing = rnd() < 0.55;
    const class12 = Math.round(clamp(normal(stream === "Vocational" ? 66 : 76, 11), 42, 98.6) * 10) / 10;
    // Main course from the stream, sometimes one or two more, which may be from a different field (e.g. CSE + Economics).
    const main = weighted(MAIN_COURSE[stream]);
    const allowed = COURSES.filter((c) => c.streams.includes(stream) && c.slug !== main).map((c) => c.slug);
    const extra = rnd() < 0.38 ? [pick(allowed), ...(rnd() < 0.3 ? [pick(allowed)] : [])] : [];
    const courses = [main, ...extra].filter((x, i, a) => a.indexOf(x) === i);
    // Exams come from the real exam catalogue: those that lead to the chosen courses and accept this stream.
    const candidates = exams.filter((e) => e.streams.includes(stream) && e.courses.some((c) => courses.includes(c)) && (!STATE_ONLY.has(e.id) || STATE_EXAM[homeState] === e.id) && e.id !== "jee-advanced");
    const chosen = candidates.filter((e) => ["jee-main", "neet-ug", "cuet-ug"].includes(e.id) || rnd() < 0.45).slice(0, 4);
    let jeeRank: number | null = null;
    const picks = chosen.map((e) => {
      const done = !appearing || rnd() < 0.35;
      let score: number | null = null;
      if (done) {
        if (e.id === "jee-main") score = jeeRank = clamp(Math.round(Math.exp(normal(Math.log(110000), 1.0))), 900, 1_100_000);
        else if (e.scoreKind === "percentile") score = Math.round(clamp(normal(74, 16), 15, 99.9) * 10) / 10;
        else if (e.scoreKind === "marks" && e.scoreMax) score = Math.round(clamp(normal(e.scoreMax * 0.62, e.scoreMax * 0.15), e.scoreMax * 0.15, e.scoreMax * 0.97));
        else if (e.scoreKind === "rank") score = clamp(Math.round(Math.exp(normal(Math.log(30000), 1.1))), 50, 400000);
      }
      return { examId: e.id, status: done ? "result" : rnd() < 0.3 ? "appeared" : "planning", score };
    });
    const group = courseBySlug(main)?.group ?? "any";
    const about = rnd() < 0.42 ? pick(rnd() < 0.6 && ABOUT[group] ? ABOUT[group]! : ABOUT.any!) : null;
    if (about && !checkAboutMe(about).ok) throw new Error(`Sample About me fails the contact-detail check: ${about}`);
    const budget = rnd() < 0.65 ? pick([100000, 150000, 200000, 300000, 500000, 800000, 1500000]) : null;
    const name = `${pick(FIRST)} ${pick(LAST)}`;
    const breakdown = seatwiseScore({
      jeeMainRank: jeeRank, class12Percent: class12, records: [],
      exams: picks.map((p) => ({ examId: p.examId, name: examById.get(p.examId)?.name ?? p.examId, scoreKind: examById.get(p.examId)?.scoreKind ?? null, score: p.score, scoreMax: examById.get(p.examId)?.scoreMax ?? null })),
      complete: { phone: false, prefs: true, budget: budget != null, city: false },
    });
    users.push({ id, name, email: `demo.student.${pad(k + 1)}@seatwise-demo.invalid`, role: "student" as const, isDemo: true, createdAt: ago(20 + Math.floor(rnd() * 25)) });
    profiles.push({
      userId: id, homeState, category: weighted(CATS), gender: rnd() < 0.46 ? "Female" : "Neutral", class12Percent: class12, class12Status: appearing ? "appearing" : "passed",
      stream, courses, branches: familiesFor(courses), states: [homeState, ...(rnd() < 0.5 ? [weighted(STATES)] : [])].filter((s, i, a) => a.indexOf(s) === i),
      ownershipPref: weighted([["any", 60], ["government", 25], ["private", 15]] as const), jeeMainRank: jeeRank, birthYear: 2008, isMinor: false,
      discoverable: rnd() < 0.92, autoShare: rnd() < 0.12, wantsScholarship: rnd() < 0.35 || (budget != null && budget <= 150000), budgetInr: budget,
      shareFields: ["name", "email", "phone"], aboutMe: about, score: breakdown.total, scoreBreakdown: breakdown, onboardedAt: ago(Math.floor(rnd() * 30)),
    });
    for (const p of picks) studentExams.push({ studentId: id, examId: p.examId, status: p.status, score: p.score });
    students.push({ id, stream, homeState, courses, budget, about, class12 });
  }
  await db.user.createMany({ data: users });
  await db.studentProfile.createMany({ data: profiles });
  await db.studentExam.createMany({ data: studentExams });
  const discoverable = new Set(profiles.filter((p) => p.discoverable).map((p) => p.userId));

  // Students save colleges that teach their courses, and browse their pages (first-party intent, after consent).
  const saves: Prisma.SavedCollegeCreateManyInput[] = [], events: Prisma.IntentEventCreateManyInput[] = [];
  for (const s of students) {
    const fits = colleges.filter((c) => s.courses.some((x) => c.courses.has(x)));
    for (const c of fits) {
      const home = c.state === s.homeState;
      if (rnd() < (home ? 0.45 : 0.18)) saves.push({ userId: s.id, institutionId: c.id, createdAt: ago(Math.floor(rnd() * 20)) });
      const views = Math.floor(rnd() * (home ? 5 : 3));
      for (let v = 0; v < views; v++) events.push({ anonymousId: `demo-${s.id}`, userId: s.id, type: "view_college", weight: 1, institutionId: c.id, state: c.state, createdAt: ago(Math.floor(rnd() * 25)) });
    }
  }
  await db.savedCollege.createMany({ data: saves });
  await db.intentEvent.createMany({ data: events });
  const saved = new Set(saves.map((x) => `${x.userId}|${x.institutionId}`));

  // Each college buys credit packs (sample payments, never counted as Razorpay revenue).
  const payments = [];
  const ledger: { institutionId: string; delta: number; reason: string; refId: string; note: string; createdById: string | null; createdAt: Date }[] = [];
  for (const c of colleges)
    for (const [pi, p] of c.packs.entries()) {
      const at = ago(40 - pi * 12);
      const id = `demo-pay-${c.code}-${pi + 1}`;
      payments.push({ id, institutionId: c.id, pack: p, credits: PACK[p].credits, amountPaise: PACK[p].paise, provider: "demo", razorpayOrderId: `demo_order_${c.code}_${pi + 1}`, razorpayPaymentId: `demo_pay_${c.code}_${pi + 1}`, status: "PAID", createdById: c.staffId, paidAt: at, createdAt: at });
      ledger.push({ institutionId: c.id, delta: PACK[p].credits, reason: "PURCHASE", refId: id, note: `${p} pack · sample payment`, createdById: c.staffId, createdAt: at });
    }
  await db.payment.createMany({ data: payments });

  // Colleges shortlist (INVITE) or make offers (OFFER) to fitting, discoverable students; students answer.
  const offers: Prisma.OfferCreateManyInput[] = [], consents: Prisma.ConsentCreateManyInput[] = [], unlocks: Prisma.UnlockCreateManyInput[] = [];
  const messages: Prisma.MessageCreateManyInput[] = [], ratings: Prisma.ContactRatingCreateManyInput[] = [];
  const active = new Map<string, number>();
  const balance = new Map(colleges.map((c) => [c.id, ledger.filter((l) => l.institutionId === c.id).reduce((a, l) => a + l.delta, 0)]));
  let receiptN = 0;
  for (const c of colleges) {
    const pool = students
      .filter((s) => discoverable.has(s.id) && s.courses.some((x) => c.courses.has(x)))
      .map((s) => ({ s, w: (s.courses[0] && c.courses.has(s.courses[0]) ? 2 : 1) + (c.state === s.homeState ? 1 : 0) + (saved.has(`${s.id}|${c.id}`) ? 2 : 0) + s.class12 / 50 + rnd() * 2 }))
      .sort((a, b) => b.w - a.w)
      .slice(0, 30 + Math.floor(rnd() * 25));
    for (const { s } of pool) {
      if ((active.get(s.id) ?? 0) >= 10) continue; // at most 10 open offers per student
      const prog = c.progs.find((p) => p.course === s.courses[0]) ?? c.progs.find((p) => s.courses.includes(p.course))!;
      const invite = rnd() < 0.6;
      const scholarship = invite ? 0 : pick([0, 25000, 50000, 75000, 100000]);
      const net = invite ? null : prog.fee - scholarship;
      const created = ago(1 + Math.floor(rnd() * 20));
      const expires = new Date(created.getTime() + 14 * DAY);
      const p = trueAccept({ branchMatch: s.courses[0] === prog.course, home: c.state === s.homeState, scholarship, overBudget: net != null && s.budget != null ? Math.max(0, net - s.budget) : 0, invite });
      const age = (NOW - created.getTime()) / DAY;
      const answered = age > 2 && rnd() < 0.8;
      const status = !answered ? (rnd() < 0.5 ? "SEEN" : "SENT") : expires.getTime() < NOW && rnd() < 0.15 ? "EXPIRED" : rnd() < p ? "ACCEPTED" : "DECLINED";
      const responded = answered ? new Date(created.getTime() + (0.2 + rnd() * 2) * DAY) : null;
      const id = `demo-offer-${c.code}-${s.id.slice(-3)}`;
      const short = c.name.replace(" (sample)", "");
      offers.push({
        id, institutionId: c.id, studentId: s.id, programmeId: prog.id, kind: invite ? "INVITE" : "OFFER",
        message: invite
          ? `Hello from ${short}. Your profile fits our ${prog.branch} programme and we would like to know more about you. If you are interested, share your details and our admissions team will call you.`
          : `We would like to offer you a seat in ${prog.branch}${scholarship ? ` with a scholarship of ₹${(scholarship / 1000).toFixed(0)},000 a year` : ""}. Accept to share your details and we will guide you through the next steps.`,
        scholarshipInr: scholarship, netFeeInr: net, expiresAt: expires, status, seenAt: status === "SENT" ? null : new Date(created.getTime() + 0.1 * DAY), respondedAt: status === "ACCEPTED" || status === "DECLINED" ? responded : null, createdById: c.staffId, createdAt: created,
      });
      if (status === "SENT" || status === "SEEN") active.set(s.id, (active.get(s.id) ?? 0) + 1);
      if (status !== "ACCEPTED") continue;
      const consentId = `demo-consent-${c.code}-${s.id.slice(-3)}`;
      consents.push({ id: consentId, receiptNo: receipt(responded!, ++receiptN), studentId: s.id, institutionId: c.id, offerId: id, via: "OFFER_ACCEPTED", fieldsShared: rnd() < 0.7 ? ["name", "email", "phone"] : ["name", "email"], expiresAt: new Date(responded!.getTime() + 180 * DAY), createdAt: responded! });
      // Most colleges open the contact with one credit, while they have credits left.
      if ((balance.get(c.id) ?? 0) > 0 && rnd() < 0.78) {
        const at = new Date(responded!.getTime() + (0.1 + rnd() * 1.5) * DAY);
        const unlockId = `demo-unlock-${c.code}-${s.id.slice(-3)}`;
        const back = rnd() < 0.05; // the student withdrew within 48 hours, so the credit came back
        unlocks.push({ id: unlockId, consentId, institutionId: c.id, studentId: s.id, unlockedById: c.staffId, creditedBack: back, createdAt: at });
        ledger.push({ institutionId: c.id, delta: -1, reason: "UNLOCK", refId: consentId, note: `Unlock ${unlockId}`, createdById: c.staffId, createdAt: at });
        balance.set(c.id, (balance.get(c.id) ?? 0) - 1);
        if (back) {
          ledger.push({ institutionId: c.id, delta: 1, reason: "CREDIT_BACK", refId: unlockId, note: "Student withdrew within 48 hours", createdById: null, createdAt: new Date(at.getTime() + DAY) });
          balance.set(c.id, (balance.get(c.id) ?? 0) + 1);
        }
        messages.push({ consentId, senderId: c.staffId, fromRole: "institution", body: `Thank you for sharing your details. Our counsellor will call you this week about ${prog.branch}. Is there a time that suits you?`, createdAt: new Date(at.getTime() + 0.2 * DAY), readAt: new Date(at.getTime() + DAY) });
        if (rnd() < 0.6) messages.push({ consentId, senderId: s.id, fromRole: "student", body: pick(["Evenings after 6 work best. Thank you!", "Could you also share the hostel fee and the scholarship rules?", "Thank you. My parents would like to join the call.", "Is there a campus visit day this month?"]), createdAt: new Date(at.getTime() + 0.6 * DAY), readAt: null });
        if (rnd() < 0.45) ratings.push({ consentId, rating: weighted([["HELPFUL", 86], ["PUSHY", 11], ["SPAM", 3]] as const), createdAt: new Date(at.getTime() + 3 * DAY) });
      }
    }
  }
  await db.offer.createMany({ data: offers });
  await db.consent.createMany({ data: consents });
  await db.unlock.createMany({ data: unlocks });
  await db.creditLedger.createMany({ data: ledger });
  await db.message.createMany({ data: messages });
  await db.contactRating.createMany({ data: ratings });

  // Re-attach real accounts: presenters running a demo college, and real students shown to demo colleges.
  const home = colleges[0]!;
  const collegeEmails = [argValue("--college")].filter(Boolean) as string[];
  const collegeIds = [...prev.realMembers];
  for (const email of collegeEmails) {
    const u = await db.user.findUnique({ where: { email } });
    if (!u) console.log(`  ${email} has not signed in yet. Sign in once at /signin with that Google account, then run this again.`);
    else collegeIds.push(u.id);
  }
  for (const id of new Set(collegeIds)) {
    const u = await db.user.update({ where: { id }, data: { role: "institution" } });
    await db.institutionMember.create({ data: { userId: id, institutionId: home.id, designation: "Admissions officer (demo)", officialEmail: u.email ?? "demo", status: "APPROVED", decidedAt: new Date(), note: "Demo account" } });
    await db.creditLedger.upsert({ where: { reason_refId: { reason: "GRANT", refId: `demo_grant_${id}` } }, update: {}, create: { institutionId: home.id, delta: 100, reason: "GRANT", refId: `demo_grant_${id}`, note: "Demo credits" } });
    console.log(`  ${u.email} runs ${home.name} with the demo credits. Open /desk.`);
  }
  const studentEmails = [argValue("--student")].filter(Boolean) as string[];
  const guestIds = [...prev.guests];
  for (const email of studentEmails) {
    const u = await db.user.findUnique({ where: { email }, include: { student: { select: { onboardedAt: true } } } });
    if (!u?.student?.onboardedAt) console.log(`  ${email} has not finished student onboarding yet. Sign in and complete it, then run this again.`);
    else guestIds.push(u.id);
  }
  for (const id of new Set(guestIds)) {
    const u = await db.user.update({ where: { id }, data: { demoGuest: true }, include: { student: { select: { courses: true } } } });
    const fits = colleges.filter((c) => u.student?.courses.some((x) => c.courses.has(x)));
    for (const c of (fits.length ? fits : colleges).slice(0, 2)) {
      const prog = c.progs.find((p) => u.student?.courses.includes(p.course)) ?? c.progs[0]!;
      await db.offer.create({
        data: { institutionId: c.id, studentId: id, programmeId: prog.id, kind: "INVITE", message: `Hello from ${c.name}. Your profile fits our ${prog.branch} programme and we would like to know more about you.`, expiresAt: new Date(NOW + 14 * DAY), createdById: c.staffId },
      });
      await db.notification.create({ data: { userId: id, kind: "offer", title: `${c.name} would like to know more about you`, body: `${prog.branch} at ${c.name}`, href: "/me#offers" } });
    }
    console.log(`  ${u.email} is visible to the demo colleges and has two sample shortlists on Home.`);
  }

  const sold = ledger.filter((l) => l.reason === "PURCHASE").reduce((a, l) => a + l.delta, 0);
  const rupees = payments.reduce((a, p) => a + p.amountPaise, 0) / 100;
  console.log(
    [
      `Demo is on (${((Date.now() - t0) / 1000).toFixed(1)} s):`,
      `  ${N_STUDENTS} sample students (${discoverable.size} discoverable, ${profiles.filter((p) => p.aboutMe).length} with an About me, ${new Set(studentExams.map((e) => e.examId)).size} different exams)`,
      `  ${colleges.length} sample colleges bought ${payments.length} credit packs: ${sold} credits for ₹${rupees.toLocaleString("en-IN")} (sample, not Razorpay revenue)`,
      `  ${offers.length} shortlists and offers · ${consents.length} accepted · ${unlocks.length} contacts opened · ${ratings.length} ratings · ${saves.length} saves`,
      "Turn it off with: npm run demo:off",
    ].join("\n"),
  );
}

(process.argv[2] === "off" ? off() : on())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
