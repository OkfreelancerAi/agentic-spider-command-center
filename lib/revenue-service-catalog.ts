/**
 * Productized service catalogue for the MIKA + SPIDER agentic work community.
 *
 * Prices are editable launch-test prices in USD, not claims about market averages.
 * A listing is not revenue: only a paid, settled order may enter the earnings ledger.
 */
export type ServiceCategory =
  | "ai-automation"
  | "ai-video"
  | "chatbots"
  | "web-development"
  | "lead-generation"
  | "social-growth"
  | "analytics"
  | "ecommerce";

export type ServiceListing = {
  id: string;
  title: string;
  category: ServiceCategory;
  buyerProblem: string;
  deliverables: string[];
  agent: "MIKA" | "SPIDER" | "CREATIVE" | "SALES" | "DATA";
  pilotPriceUsd: number;
  turnaroundBusinessDays: number;
  humanReview: boolean;
  acceptanceCriteria: string[];
};

export const REVENUE_SERVICE_CATALOG: readonly ServiceListing[] = [
  {
    id: "workflow-automation-audit",
    title: "AI Workflow Automation Sprint",
    category: "ai-automation",
    buyerProblem: "Repetitive admin, research, reporting, or hand-off work wastes team time.",
    deliverables: ["Current-process map", "One working automation prototype", "Error and hand-off tests", "Short operator guide"],
    agent: "MIKA",
    pilotPriceUsd: 149,
    turnaroundBusinessDays: 5,
    humanReview: true,
    acceptanceCriteria: ["Buyer approves the workflow scope", "Prototype passes agreed test cases", "No production credentials copied into prompts or logs"],
  },
  {
    id: "ai-video-pack",
    title: "AI Short-Form Video Pack",
    category: "ai-video",
    buyerProblem: "A business needs consistent short-form creative for product or service promotion.",
    deliverables: ["Three edited vertical videos", "Captions and hooks", "One revision round", "Exported social-ready files"],
    agent: "CREATIVE",
    pilotPriceUsd: 129,
    turnaroundBusinessDays: 4,
    humanReview: true,
    acceptanceCriteria: ["All assets use buyer-approved claims and brand assets", "Exports meet agreed aspect ratio and duration", "Music and media rights are checked"],
  },
  {
    id: "support-chatbot-starter",
    title: "Customer Support Chatbot Starter",
    category: "chatbots",
    buyerProblem: "The business needs faster answers to common customer questions.",
    deliverables: ["FAQ knowledge map", "Chatbot prototype", "Fallback and escalation paths", "Conversation test report"],
    agent: "MIKA",
    pilotPriceUsd: 249,
    turnaroundBusinessDays: 7,
    humanReview: true,
    acceptanceCriteria: ["Answers cite approved source material", "Unknown questions escalate instead of hallucinating", "Buyer signs off before public launch"],
  },
  {
    id: "landing-page-conversion",
    title: "Landing Page and Conversion Fix",
    category: "web-development",
    buyerProblem: "A product page is unclear, slow, or not converting visitors into leads.",
    deliverables: ["One-page landing page improvement", "Mobile and accessibility checks", "Lead capture integration", "Deployment handover notes"],
    agent: "MIKA",
    pilotPriceUsd: 299,
    turnaroundBusinessDays: 7,
    humanReview: true,
    acceptanceCriteria: ["Buyer approves copy and claims", "Form submission is tested end to end", "No deployment without owner approval"],
  },
  {
    id: "qualified-lead-research",
    title: "B2B Lead Research Pack",
    category: "lead-generation",
    buyerProblem: "A sales team needs a focused list of relevant prospects, not scraped bulk contacts.",
    deliverables: ["25 researched business prospects", "Public business contact/source links", "Fit rationale and personalization notes", "CSV handoff"],
    agent: "SALES",
    pilotPriceUsd: 99,
    turnaroundBusinessDays: 3,
    humanReview: true,
    acceptanceCriteria: ["Every row has a source URL", "No guessed personal emails or fabricated facts", "Outreach complies with applicable privacy and marketing rules"],
  },
  {
    id: "social-content-calendar",
    title: "Social Content Calendar",
    category: "social-growth",
    buyerProblem: "A small business needs a repeatable content plan tied to its offer.",
    deliverables: ["Two-week content calendar", "Six post drafts", "Three creative briefs", "Calls-to-action and measurement plan"],
    agent: "CREATIVE",
    pilotPriceUsd: 89,
    turnaroundBusinessDays: 3,
    humanReview: true,
    acceptanceCriteria: ["Posts match buyer voice and approved claims", "No auto-publishing without explicit approval", "Each post has a measurable objective"],
  },
  {
    id: "market-intelligence-brief",
    title: "Market and Competitor Intelligence Brief",
    category: "analytics",
    buyerProblem: "A founder needs sourced market signals before making a product or campaign decision.",
    deliverables: ["Competitor comparison", "Trend and demand signals", "Source-linked evidence", "Prioritized next actions"],
    agent: "SPIDER",
    pilotPriceUsd: 119,
    turnaroundBusinessDays: 4,
    humanReview: true,
    acceptanceCriteria: ["Material claims have source links and dates", "Facts are separated from estimates", "No unsupported revenue or market-size claims"],
  },
  {
    id: "ecommerce-product-page",
    title: "Ecommerce Product Page Optimization",
    category: "ecommerce",
    buyerProblem: "Product pages need clearer information and stronger buyer confidence.",
    deliverables: ["Five product-page rewrites", "SEO titles and descriptions", "Image and FAQ recommendations", "Conversion checklist"],
    agent: "SALES",
    pilotPriceUsd: 119,
    turnaroundBusinessDays: 4,
    humanReview: true,
    acceptanceCriteria: ["Product facts and prices are verified against seller sources", "No fake reviews, scarcity, or unsupported claims", "Buyer approves changes before publication"],
  },
] as const;

export function getServiceListing(id: string): ServiceListing | undefined {
  return REVENUE_SERVICE_CATALOG.find((item) => item.id === id);
}
