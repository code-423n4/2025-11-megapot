# Jackpot Game Design — Discussion Summary

## 1. Game Mechanics Recap
- Players buy NFT tickets with **5 normal numbers + 1 bonusball**.
- There are **12 tiers** (0–5 normal matches × PB/no PB), with **tierWeights[12]** controlling how the prize pool is split.
- **Normal range (N)** is fixed at deployment, but **bonusball range (M)** grows dynamically with prize pool size to ensure LP profitability.

---

## 2. Key Variables We Tuned
- **N (normalBallMax)** → fixed, sets base difficulty.  
- **M (bonusballMax)** → dynamic, rises with PP.  
- **Tier weights** → configurable distribution across tiers.  
- **LP edge (p_edge)** → target margin (we used 30%).  
- **Ticket price (P)** → $1 baseline.

---

## 3. $1 Floor Guarantee
- A true **$1 per winning ticket (≥1 match)** floor requires:  
  \[
  \text{floorCost}(N,M) = \binom{N}{5}M - \binom{N-5}{5}(M-1)
  \]
- Example: **N=35, M=5** → ~1,053,136 winning combos.  
  → Requires **$1.05M PP** just to fund the floor.  
- Only prize pools **above this threshold** can guarantee $1 and still have leftover.

---

## 4. Trade-offs in Choosing N
- **Smaller N** → more winners, floor feasible at lower PP, but less leftover for jackpots/mid tiers.  
- **Larger N** → fewer winners, floor requires bigger PP, but once feasible leaves much higher leftover % for jackpots.  
- **Dynamic M** steps create kinks; at some N (e.g., 33) the curve looks smoother because step sizes align with PP increments.

---

## 5. Voucher / Replay Ideas
- **Free tickets**: if everyone redeems, LP edge can flip negative.  
- **Fair-value tickets (70¢ buy-in on $1 ticket)**: neutral EV per voucher, but LP effective edge drops from 30% → ~20% if redemption is 100%.  
- **PB-only replays**: much cheaper for LPs since PB-only is rare (~9% at N=35, M=5).  
- **Key principle**: vouchers dilute LP edge in proportion to redemption rate.

---

## 6. Optimal N Ranges by Pool Size
- **PP < $1M** → N ≈ 32–34: keeps M=5, floor feasible near $1M.  
- **PP $1–3M** → N ≈ 34–36: balances feasibility + leftover for jackpots.  
- **PP $3–10M** → N ≈ 38–40: floor cheap relative to PP, strong jackpots.

---

## 7. Concrete Modeling for N=36
- At **PP = $1M, 2M, 5M, 10M**:  
  - **M rises 5 → 38** across this range.  
  - Floor just feasible at $1M; leftover grows to ~50–60% by $10M.  
- With original weights, small tiers (<$1) dominate; with **$1 floor enforced**, every ≥1-match winner gets $1 + leftover share.  
- Removing **Tier 2 (1-only)** and redistributing its 17% boosts jackpots and mid-tier payouts.

---

## 8. Takeaways
- The **$1 floor** is the binding constraint: requires PP above a sharp threshold (scales with N).  
- Choosing **N** is about aligning typical PP size with that threshold.  
- **Tier weight tuning** (e.g. removing low-tier allocations) shifts bonus upside toward jackpots.  
- **Voucher/replay systems** are possible but must be throttled (expiry, co-pay, PB-only targeting) to protect LP edge.

---

## Next Step
Build a **side-by-side comparison** for **N=34, 35, 36** at **PP = $1M, 2M, 5M, 10M**, showing:
- Computed M  
- Floor feasibility  
- Leftover %  
- Per-tier payouts  

to pick the best N for expected pool sizes and UX balance.
