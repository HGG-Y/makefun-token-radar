// Farming economics are a planning scenario. The sealed snapshot contains no fee quotes,
// points schedules, distribution terms, deposit minimums or evidence of a user's eligibility.
import type { SnapshotProtocol } from './model.ts';

export interface FarmStep {
  title: string;
  text: string;
  cost: string;
  time: string;
}

export interface FarmPlan {
  route: string;
  mode: 'Pilot' | 'Watch';
  reason: string;
  chain: string;
  capital_usd: number;
  fee_budget_usd: number;
  days: number;
  minutes: number;
  break_even_usd: number;
  risk: string;
  assumptions: string;
  steps: FarmStep[];
}

interface Route {
  label: string;
  verify: string;
  action: string;
  exit: string;
  risk: string;
  observationOnly?: boolean;
  sameDay?: boolean;
}

const vault: Route = {
  label: 'Curated vault',
  verify: 'Identify one vault this manager operates. Match the deposit asset, manager address and redemption terms in the host app.',
  action: 'Preview a supply to that vault and the shares receivable. If the published campaign names this vault, deposit only the verified asset.',
  exit: 'Redeem the shares to the original asset. Compare proceeds with the redemption preview.',
  risk: 'A manager can change exposures. A withdrawal queue can keep vault shares locked.',
};
const lend: Route = {
  label: 'Supply only',
  verify: 'Find one supported supply market. Check the collateral asset, free liquidity and the withdrawal fee.',
  action: 'Supply a supported asset without borrowing against it. Record the receipt balance and preview a full withdrawal.',
  exit: 'Withdraw supply and confirm the asset returned to the wallet. Revoke any unused allowance.',
  risk: 'Utilization can delay a withdrawal even when the supply balance is visible.',
};
const swap: Route = {
  label: 'Spot swap',
  verify: 'Choose a liquid pair supported on both sides. Preview a small quote in each direction and check minimum received.',
  action: 'If the official terms count swaps, execute one capped spot swap for an asset you actually need. Save the receipt and amount received.',
  exit: 'Record the ending balance. Keep a reverse quote available if you need to unwind.',
  risk: 'Spread, price impact and asset movement can exceed the wallet gas estimate.',
  sameDay: true,
};
const stake: Route = {
  label: 'Stake and redeem',
  verify: 'Read the staking contract, bond period, slashing terms and unbonding delay. Confirm redemptions are open.',
  action: 'Preview a stake of the supported asset, record the expected receipt and queue position, then stake only inside the time budget.',
  exit: 'Request unbonding by the planned end date less the published delay. Verify the final asset receipt.',
  risk: 'Slashing and an unbonding queue can reduce capital or extend the holding period.',
};
const yieldVault: Route = {
  label: 'Vault deposit',
  verify: 'Read the vault strategy, accepted asset, entry price and withdrawal queue. Check if fees are charged on entry, profit or exit.',
  action: 'Preview a single unlevered vault deposit. Save the minted-share count, deposit exchange rate and terms for exit.',
  exit: 'Redeem shares and compare the exit exchange rate with the saved deposit rate.',
  risk: 'Strategy losses reduce the redemption value. A quoted yield does not bound capital loss.',
};
const stable: Route = {
  label: 'Redemption check',
  verify: 'Locate published redemption terms, reserves, minimum lot and wallet restrictions. Verify a direct route back to the underlying.',
  action: 'If public mint and redemption are both available within budget, test one small mint and record the underlying paid and units received.',
  exit: 'Redeem to the original asset; check reserve coverage and the amount received against the preview.',
  risk: 'Secondary-market liquidity may disappear if direct redemption is closed.',
};
const bridge: Route = {
  label: 'Bridge route',
  verify: 'Confirm source and destination chains, the canonical receiving asset, minimum amount and a supported return route.',
  action: 'Quote both legs with destination gas included. Send a test amount and wait for the destination receipt before any other action.',
  exit: 'Verify final settlement on the receiving chain. If returning, compare the return quote with the remaining fee budget.',
  risk: 'A source receipt does not establish final settlement on the destination chain.',
  sameDay: true,
};
const derivatives: Route = {
  label: 'Market observation',
  verify: 'Read collateral rules, liquidation terms, trading fees and funding. Check for an official no-position test or learning campaign.',
  action: 'Run a read-only trade and close preview. Record both fees, funding and maximum loss; observe until an explicitly eligible unlevered action exists.',
  exit: 'Close the preview without signing. Recheck the official campaign only if a documented route appears.',
  risk: 'Liquidation, leverage and funding can dominate any speculative distribution.',
  observationOnly: true,
};
const prediction: Route = {
  label: 'Market rules review',
  verify: 'Open a published market. Read its resolution source, dispute window and regional participation rules.',
  action: 'Compare best bid and ask without placing an order. Record the spread, settlement date and whether any official campaign recognizes research or testnet use.',
  exit: 'If eligibility requires an unwanted directional position, stay on the watchlist.',
  risk: 'A wrong outcome can lose the entire stake. Settlement may be disputed.',
  observationOnly: true,
};
const debt: Route = {
  label: 'Debt simulation',
  verify: 'Identify supported collateral, minimum debt, the liquidation ratio and the stability fee.',
  action: 'Preview opening and repaying a minimum-size vault without signing. Record the required collateral and stressed liquidation price.',
  exit: 'Skip the position if a campaign requires debt, or repayment and collateral release cannot be tested.',
  risk: 'Collateral can be liquidated before a speculative reward is distributed.',
  observationOnly: true,
};
const network: Route = {
  label: 'Network activity review',
  verify: 'Verify the chain ID, chain explorer, native gas asset and published participation rules. Check for a supported testnet.',
  action: 'If an official campaign accepts testnet actions, obtain faucet funds and preview the specified action there. Save its explorer receipt if completed.',
  exit: 'Treat mainnet actions as a separate review. Do not spend money just to populate an address history.',
  risk: 'A testnet transaction may never confer mainnet eligibility.',
  observationOnly: true,
};
const cover: Route = {
  label: 'Cover quote',
  verify: 'Read the policy wording, excluded incidents, claim proof and maximum payout on a position you already hold.',
  action: 'Request a quote without buying. Record premium, coverage period and whether you could substantiate a claim.',
  exit: 'Skip the policy if the underlying exposure is absent or the exclusion list removes the protection you need.',
  risk: 'Premiums are an expense; an excluded loss is uninsured.',
  observationOnly: true,
};
const governance: Route = {
  label: 'Governance review',
  verify: 'Locate an official proposal and its voting-power checkpoint. Check whether holding or delegation was required on the snapshot date.',
  action: 'Read the proposal, voting method and eligibility terms. Preview your existing voting power; record the result without buying voting rights.',
  exit: 'If the checkpoint has passed or your address has no voting power, mark this round ineligible.',
  risk: 'Delegating or voting after a snapshot cannot retroactively qualify an address.',
  observationOnly: true,
};
const liquidity: Route = {
  label: 'Liquidity preview',
  verify: 'Inspect the managed pool, its pair weights, fee tier, rebalancing policy and withdrawal liquidity.',
  action: 'Quote minting and burning a small share of the same pool. Compare the two token amounts and save the allocation at entry.',
  exit: 'Preview both redemption legs and their conversion back to the starting asset. Exit on a liquidity restriction.',
  risk: 'Price divergence and rebalancing can leave the position holding mostly the weaker asset.',
};
const bitcoin: Route = {
  label: 'BTC backing review',
  verify: 'Identify the backing asset, custody mechanism and native BTC redemption terms in the official docs.',
  action: 'Look up a completed public redemption. Compare its two transaction receipts, elapsed time, fees and minimum amount.',
  exit: 'Revisit only if independent redemption and a wallet-sized minimum can be verified.',
  risk: 'Custody and redemption delays can decouple the receipt token from native BTC.',
  observationOnly: true,
};
const index: Route = {
  label: 'Basket review',
  verify: 'Inspect basket constituents, component weights, rebalancing fees and the minimum redemption size.',
  action: 'Quote buying and redeeming one budget-sized basket. Compare net redemption proceeds with the entry quote before considering any order.',
  exit: 'Recheck redemption at the planned exit; a thin component can block settlement of the basket.',
  risk: 'A diversified label can conceal concentrated or illiquid components.',
  observationOnly: true,
};
const restricted: Route = {
  label: 'Access review',
  verify: 'Check residency, investor qualifications, minimum subscription, settlement delay and the published redemption window.',
  action: 'Use a public subscription or redemption preview. Record the minimum ticket and any restrictions before considering a wallet action.',
  exit: 'Keep the entry on watch until eligibility and a budget-sized redemption path are documented.',
  risk: 'Account restrictions, redemption windows or minimum tickets can rule out a retail position.',
  observationOnly: true,
};
const payment: Route = {
  label: 'Payment utility',
  verify: 'Check supported addresses, asset and service fees. Confirm the recipient and whether a real payment qualifies under published terms.',
  action: 'Use a small payment you already need. Save the recipient confirmation and both wallet balances; never manufacture payment volume.',
  exit: 'Match the settled amount to the invoice or receipt. There is no position to hold.',
  risk: 'A payment is usually irreversible; verify the recipient and unit of account.',
  sameDay: true,
};
const review: Route = {
  label: 'Documentation review',
  verify: 'Find the official product and an explicitly eligible public action. Verify the network, minimum amount and exit procedure.',
  action: 'Preview an eligible action and its exit without signing. Record both quotes and the published participation rule.',
  exit: 'Return only after the protocol documents an accessible route and a verifiable exit.',
  risk: 'A category label alone does not establish a usable product, an incentive or an exit.',
  observationOnly: true,
};

function routeFor(category: string | null): Route {
  switch (category) {
    case 'Risk Curators': case 'Onchain Capital Allocator': return vault;
    case 'Lending': case 'Collateral Markets': return lend;
    case 'Dexs': return swap;
    case 'Staking Pool': case 'Restaking': return stake;
    case 'Yield': case 'Yield Aggregator': case 'Farm': return yieldVault;
    case 'Dual-Token Stablecoin': case 'Stablecoin Wrapper': case 'Stablecoin Issuer': return stable;
    case 'Cross Chain Bridge': return bridge;
    case 'Derivatives': case 'Interest Rate Derivatives': case 'Basis Trading': case 'Leveraged Farming':
      return derivatives;
    case 'CDP': case 'CDP Manager': return debt;
    case 'Prediction Market': return prediction;
    case 'Governance Incentives': return governance;
    case 'Indexes': return index;
    case 'Liquidity Manager': return liquidity;
    case 'Chain': return network;
    case 'Anchor BTC': case 'Decentralized BTC': return bitcoin;
    case 'Insurance': return cover;
    case 'Crypto Card Issuer': return restricted;
    case 'RWA': case 'OTC Marketplace': case 'Uncollateralized Lending': case 'CeDeFi': return restricted;
    case 'Payments': return payment;
    default: return review;
  }
}

function watchReason(p: SnapshotProtocol, route: Route, age: number | null): string | null {
  if (route.observationOnly) return route.risk;
  if (p.chains.length === 0) return 'No network is listed. Verify deployment before allocating capital.';
  if (p.change_7d === null) return 'Seven-day TVL change is missing. Recheck flows before sizing a position.';
  if (p.change_7d <= -20 || p.change_7d >= 200) return 'TVL moved ' + p.change_7d.toFixed(1) + '% in seven days. Investigate flows before funding.';
  if (age === null || age < 30) return 'Listing history is missing or under 30 days. Review another snapshot before funding.';
  return null;
}

const HOURLY_TIME_COST = 15;
const ANNUAL_FUNDING_RATE = 0.05;
const usd = (n: number) => '$' + n.toFixed(2);

export function buildFarmPlan(p: SnapshotProtocol, age: number | null): FarmPlan {
  const route = routeFor(p.category);
  const chain = p.chains[0] || 'unverified network';
  const restriction = watchReason(p, route, age);
  const mode = restriction ? 'Watch' : 'Pilot';
  const reason = restriction || 'Consider only after official terms confirm this action and a budget-sized exit.';
  const verify: FarmStep = {
    title: 'Verify access',
    text: 'Check ' + p.name + ' on ' + chain + '. ' + route.verify,
    time: '10 min', cost: '$0',
  };

  if (mode === 'Watch') {
    return {
      route: route.label, mode, reason, chain, capital_usd: 0, fee_budget_usd: 0,
      days: 0, minutes: 20, break_even_usd: 5, risk: route.risk,
      assumptions: 'Desk review only: 20 min valued at $15/h. No position or reward assumed.',
      steps: [
        verify,
        {title: 'Audit the route', text: route.observationOnly ? route.action : 'Preview, without signing, the documented entry and exit for ' + p.name + '. Record its minimum amount, full fee quote and the condition needed to reopen the pilot.', cost: '$0, no signature', time: '5 min'},
        {title: 'Set a recheck', text: (route.observationOnly ? route.exit : reason) + ' Save the source and review again in seven days.', cost: '$0', time: '5 min to record'},
      ],
    };
  }

  // A uniform, small study budget; caps are choices, never live gas quotes.
  const capital = age! < 90 || p.tvl_usd < 50_000_000 || p.change_7d! < 0 ? 50 : 100;
  const feeBudget = chain === 'Ethereum' || chain === 'Bitcoin' ? 12 : 4;
  const days = route.sameDay ? 0 : age! < 180 ? 14 : 7;
  const minutes = 10 + 10 + 10 + (days / 7) * 5 + 5;
  const timeCost = minutes * HOURLY_TIME_COST / 60;
  const carry = capital * ANNUAL_FUNDING_RATE * days / 365;
  const hurdle = Math.ceil((feeBudget + timeCost + carry) * 100) / 100;
  const steps: FarmStep[] = [
    verify,
    {title: 'Price the round trip', text: 'Confirm this exact activity is eligible in published terms. Preview all fees, approvals, spread and exit. Skip if costs exceed $' + feeBudget + ' or the funds cannot exit within ' + (days ? days + ' days.' : 'one day.'), cost: '$0 to quote', time: '10 min'},
    {title: 'Run a small pilot', text: route.action + ' Cap total capital at $' + capital + ' and save the transaction ID.', cost: 'Up to $' + capital + ' exposed; costs inside the $' + feeBudget + ' round-trip cap', time: '10 min'},
  ];
  if (days) steps.push({title: 'Review the position', text: 'Every seven days check exit liquidity and published eligibility. Unwind early if redemptions tighten or the action stops qualifying. ' + route.risk, cost: '$0 to inspect', time: '5 min weekly for ' + days + ' days'});
  steps.push({title: 'Settle and reconcile', text: route.exit + ' Log net costs. Revisit a claim only if the official terms name this wallet and the reward covers any added claim fee.', cost: 'Exit included in the $' + feeBudget + ' cap', time: '5 min'});
  return {
    route: route.label, mode, reason, chain, capital_usd: capital, fee_budget_usd: feeBudget,
    days, minutes, break_even_usd: hurdle, risk: route.risk,
    assumptions: 'Scenario hurdle: $' + feeBudget + ' round-trip cost cap + ' + usd(timeCost) + ' time (' + minutes + ' min at $15/h) + ' + usd(carry) + ' capital carry (5%/yr). Excludes losses, taxes and any claim fee. Rewards unconfirmed.',
    steps,
  };
}

export function farmStepText(step: FarmStep): string {
  return step.title + '. ' + step.text + ' Cost: ' + step.cost + '. Time: ' + step.time + '.';
}
