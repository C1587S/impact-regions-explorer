# impact-regions-explorer

Page for exploring the CIL impact regions by country: the 2017 regions (GADM 2.0, LandScan 2011, WorldClim 1.4) and the 2024 regions (GADM 4.1, LandScan 2024, WorldClim 2.1).

The page is written with the ArcGIS Maps SDK for JavaScript. This repository holds no data. The page reads layers in ArcGIS Online that are shared with their owner only, so it asks for a sign-in to ArcGIS Online and shows nothing without one.

## Files

| File | Contents |
| --- | --- |
| `index.html` | The Country explorer |
| `inputs.html` | The page "Effect of each input": the regions at each step from the 2017 to the 2024 regions |
| `boundaries.html` | The page "Region boundaries": the two sets of regions with a swipe, the country borders, the admin units and the details of a clicked region |
| `effects.js` | The table of the steps and the bars of the effects, which two pages share |
| `search.js`, `shared.css` | The search of the header, the flags and the way back to all countries, which every page shares |
| `config.json` | The items the page reads, the OAuth Client ID, and the names, colours and classes it shows |
| `oauth-callback.html` | The page the sign-in window returns to when the page is shown inside another page |
| `flags/` | One square flag per country, named by its three-letter code, from [flag-icons](https://github.com/lipis/flag-icons) (MIT licence, in `flags/LICENSE`). A code with no flag has a grey file |

`config.json` is written by a script kept with the layers. The Client ID only names the application at sign-in. It is not a secret.

## Address

https://c1587s.github.io/impact-regions-explorer/
