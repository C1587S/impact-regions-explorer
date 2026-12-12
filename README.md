# impact-regions-explorer

Page for exploring the CIL impact regions by country: the 2017 regions (GADM 2.0, LandScan 2011, WorldClim 1.4) and the 2024 regions (GADM 4.1, LandScan 2024, WorldClim 2.1).

The page is written with the ArcGIS Maps SDK for JavaScript. This repository holds no data. The page reads layers in ArcGIS Online that are shared with their owner only, so it asks for a sign-in to ArcGIS Online and shows nothing without one.

## Files

| File | Contents |
| --- | --- |
| `index.html` | The Country explorer |
| `inputs.html` | The page "Effect of each input": the regions at each step from the 2017 to the 2024 regions |
| `map.html` | Every page of maps, by the `page` in its address: `boundaries`, `population`, `changes`, `by_country`, `differences`, `admin`. Each has the search, the list of layers, the swipe, the summary of a country and the details of a clicked region |
| `gadm.html` | The page "GADM changes": one row per country, with the units of GADM 2.0 and GADM 4.1 and the main change |
| `boundaries.html` | The old address of the page "Region boundaries", which leads to `map.html` |
| `save.html` | A small window that saves a file for a page inside the app, which may not start a download itself |
| `effects.js` | The table of the steps and the bars of the effects, which two pages share |
| `search.js`, `shared.css` | What every page shares: the search, the sign-in, the links between pages, and the style |
| `config.json` | The items the page reads, the OAuth Client ID, and the names, colours and classes it shows |
| `oauth-callback.html` | The page the sign-in window returns to when the page is shown inside another page |
| `flags/` | One square flag per country, named by its three-letter code, from [flag-icons](https://github.com/lipis/flag-icons) (MIT licence, in `flags/LICENSE`). A code with no flag has a grey file |

`config.json` is written by a script kept with the layers. The Client ID only names the application at sign-in. It is not a secret.

## Address

https://c1587s.github.io/impact-regions-explorer/
