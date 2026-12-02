# CryptoForest

**The living market.** Every coin is a seed. Every market is a season.

CryptoForest shows the crypto market as a living 3D forest. This first version is the hero: the ten largest coins grow as ten different trees on a floating island, driven by live market data.

## What you see

- **Tree size is market cap.** Bitcoin is the golden-veined oak in the middle of the clearing; the rest ring it by rank.
- **Leaves are the last 24 hours.** Rising coins fill out and send up points of light. Falling coins thin out, turn toward autumn and drop leaves.
- **Glowing roots join coins that move together**, computed from the correlation of their hourly prices over the past seven days. Stablecoins share their own root.
- **The sun arc is a seven-day timeline.** Drag the sun back to see how the forest stood earlier in the week, or press *Replay the week*.
- **Pick a tree** to fly to it and read its price, market cap, seven-day chart and what the tree is saying.

| Coin | Species |
| --- | --- |
| Bitcoin | Golden-veined oak |
| Ethereum | Crystal tree |
| Tether | Evergreen fir |
| XRP | Cherry blossom |
| BNB | Ginkgo |
| Solana | Bamboo grove |
| USDC | Blue spruce |
| Dogecoin | Autumn maple |
| TRON | Weeping willow |
| Cardano | Bonsai pine |

Any other coin that enters the top ten gets a fallback species (birch, maple, linden or willow).

## Stack

- Vite, React 19, TypeScript
- three.js with React Three Fiber and drei
- `postprocessing` for bloom, vignette and AgX tone mapping
- zustand for state
- Market data from the free [CoinGecko](https://www.coingecko.com/en/api) `coins/markets` endpoint, fetched in the browser and refreshed every minute. If it can't be reached the page shows clearly labelled sample data and keeps retrying.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Add `?nofx` to the URL to turn off post-processing when debugging.

## Brand palette

| Name | Hex |
| --- | --- |
| Forest | `#0B1612` |
| Moss | `#1B382A` |
| Growth | `#72B879` |
| Gold | `#D8BA76` |
| Decay | `#BC6957` |

Type: Young Serif for display, Geist for interface text.
