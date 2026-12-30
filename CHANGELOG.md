# Changelog

## [0.20.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.19.0...v0.20.0) (2026-12-30)


### Features

* **account-deletion:** implement account deletion functionality with preview and cleanup ([fdac560](https://github.com/Soul-Ajay4502/pickbid/commit/fdac560e59706123c86a5d6dda6aee6bcbe10659))
* **card-editor:** add CardBanner component for player card editing interface ([b4930f8](https://github.com/Soul-Ajay4502/pickbid/commit/b4930f8d82ff34221e789523df1de7a685fb785a))
* **discover:** enhance league discovery with detailed league data and filters ([edd2ffd](https://github.com/Soul-Ajay4502/pickbid/commit/edd2ffdde0abede61dcd1c98bcec68839378b3bd))
* introduce PlayerPhotos context for managing player images across components ([c2cb188](https://github.com/Soul-Ajay4502/pickbid/commit/c2cb188cf65a9d9e49b552269b1bea3bfef211c9))

## [0.19.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.18.0...v0.19.0) (2026-12-30)


### Features

* **ad-free:** implement ad-free functionality for auction, watch, and live-stream screens ([decaa52](https://github.com/Soul-Ajay4502/pickbid/commit/decaa52346cda74f250a920ae9cebd0ad8a298c6))
* add ads.txt for ad configuration ([140a59c](https://github.com/Soul-Ajay4502/pickbid/commit/140a59cfafed0ac4028a2a0b0792a4a519591932))
* add functionality to sync new Google sign-ups with Resend contacts ([81d6540](https://github.com/Soul-Ajay4502/pickbid/commit/81d654061ebdcf1638671a8deccc6cfb97d2d02e))
* add ReportsTab component for detailed platform analytics ([e2b9ca4](https://github.com/Soul-Ajay4502/pickbid/commit/e2b9ca451469872e343cffcffa8e5e1eac8b0ce7))
* **award:** add logoUrl to team data structure and enhance award rendering with team logos ([7771933](https://github.com/Soul-Ajay4502/pickbid/commit/77719335ad05d8055474dc6cfec85e90992c30ec))
* **award:** enhance award rendering with dynamic title stacking and improved layout ([53f4b70](https://github.com/Soul-Ajay4502/pickbid/commit/53f4b70b3199fbf7cc09528b5dd0224b06ab3af4))
* **awards:** implement autoPlayerOfMatch logic and update related documentation ([4a59ecc](https://github.com/Soul-Ajay4502/pickbid/commit/4a59ecc8981f41e5a4a55804ff0ae4fffe47c38c))
* **broadcast:** add tm-obsidian color variable for match cards ([76559a9](https://github.com/Soul-Ajay4502/pickbid/commit/76559a9377263412b9f8f751963cff48c009c824))
* enhance player documents page with filtering and improved UI components ([8d91ebd](https://github.com/Soul-Ajay4502/pickbid/commit/8d91ebd6d68fefc6251b9a5d315891051f4786b0))
* enhance tournament status logic to account for registration state and player slots ([e5c1fbc](https://github.com/Soul-Ajay4502/pickbid/commit/e5c1fbc093123e51f02884904528a401eb53c07d))
* Implement pre-assigned player roles and dialogs ([49a083a](https://github.com/Soul-Ajay4502/pickbid/commit/49a083ab7574dede1f2f1fc9ec94e5305ef0b2fa))
* **matches:** introduce TeamEdge component for visual separation of teams ([76559a9](https://github.com/Soul-Ajay4502/pickbid/commit/76559a9377263412b9f8f751963cff48c009c824))
* **profile:** add seasons endpoint and integrate into profile page ([096d64f](https://github.com/Soul-Ajay4502/pickbid/commit/096d64f72fcd9fe709d7a3ff26844d7c2adbbfc2))
* **rewards:** implement rewards page with new fonts, loading skeleton, and styles ([118fde2](https://github.com/Soul-Ajay4502/pickbid/commit/118fde280100c9fac22d1af529e721813965da4d))
* **sitemap:** implement getIndexablePublicLeagues function and update sitemap logic ([140a59c](https://github.com/Soul-Ajay4502/pickbid/commit/140a59cfafed0ac4028a2a0b0792a4a519591932))
* **tournament:** enhance metadata generation to exclude empty tournaments from indexing ([140a59c](https://github.com/Soul-Ajay4502/pickbid/commit/140a59cfafed0ac4028a2a0b0792a4a519591932))


### Bug Fixes

* refine global styles for admin console ([e2b9ca4](https://github.com/Soul-Ajay4502/pickbid/commit/e2b9ca451469872e343cffcffa8e5e1eac8b0ce7))
* **tournament:** update TeamCrest image handling for better logo display ([76559a9](https://github.com/Soul-Ajay4502/pickbid/commit/76559a9377263412b9f8f751963cff48c009c824))


### Code Refactoring

* **matches:** enhance FeaturedMatch and MatchCard components with improved layout and styling ([76559a9](https://github.com/Soul-Ajay4502/pickbid/commit/76559a9377263412b9f8f751963cff48c009c824))
* **ScorerKeypad:** simplify key handling and remove unnecessary state management ([ccf7e0a](https://github.com/Soul-Ajay4502/pickbid/commit/ccf7e0a3b2c48dfaadc59889a36a0e20d9fe2bd1))
* **utils:** extend cloudinaryImage function to support 'pad' mode for logo images ([76559a9](https://github.com/Soul-Ajay4502/pickbid/commit/76559a9377263412b9f8f751963cff48c009c824))

## [0.18.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.17.0...v0.18.0) (2026-12-21)


### Features

* add AdSense site ownership token to metadata ([ee09071](https://github.com/Soul-Ajay4502/pickbid/commit/ee09071ebab4ecaf1f1510ca4207653464075f10))
* add leaderboards section to documentation ([4b6b487](https://github.com/Soul-Ajay4502/pickbid/commit/4b6b487d19f1940507851794fb4d5842fe0d44a1))
* add live-stream overlay functionality ([343e655](https://github.com/Soul-Ajay4502/pickbid/commit/343e6555fa4e8039223b777b0622ecf519af6236))
* add MatchCard and MatchesHero components for match display ([c8f8418](https://github.com/Soul-Ajay4502/pickbid/commit/c8f8418e1981bb026579833bd632efa16896f59d))
* add sample data and visuals for landing page showcase ([0506f50](https://github.com/Soul-Ajay4502/pickbid/commit/0506f50a85916409aa4c688ad6fbfffea5c0c181))
* add TeamScheduleDialog component for displaying team schedules ([d642971](https://github.com/Soul-Ajay4502/pickbid/commit/d6429710ab2cd8a2195f19fe6d7d0a5049011feb))
* adjust font sizes for form fields on touch screens ([87281f8](https://github.com/Soul-Ajay4502/pickbid/commit/87281f8c2d48f58b77c80aca7efc7014c32c8f69))
* enhance dashboard with new mobile leagues interface and search functionality ([6fe2547](https://github.com/Soul-Ajay4502/pickbid/commit/6fe2547d5d776e56aa1c9a6cb9bc53376ff2f9af))
* filter out cards without photos in getTopBids function ([c448444](https://github.com/Soul-Ajay4502/pickbid/commit/c448444aa150a41af2a400b8c7f489676b164a17))
* integrate AdSense client ID into metadata and layout ([6935753](https://github.com/Soul-Ajay4502/pickbid/commit/69357539f66757d33369d2c5bff7ffd3a8c54a82))
* **league:** enhance sidebar and chrome components with improved styling and functionality ([d20e894](https://github.com/Soul-Ajay4502/pickbid/commit/d20e894f1e312fc068aba790cd00fbdcad8fd674))
* sold share cards, team logos, points table → team fixtures ([#34](https://github.com/Soul-Ajay4502/pickbid/issues/34)) ([8a4b319](https://github.com/Soul-Ajay4502/pickbid/commit/8a4b3197d37d0424f39398f0abce86e10cee574c))
* **teams:** add new components for team management and player selection ([c3182a5](https://github.com/Soul-Ajay4502/pickbid/commit/c3182a5c0ad99291a83a120104cb02c7f12f04e8))
* update token handling for player card operations and enhance image upload error handling ([401fed5](https://github.com/Soul-Ajay4502/pickbid/commit/401fed59ee3f3cff33355bae0400ab9bcda04d9e))


### Code Refactoring

* enhance tournament UI components with improved styling and structure ([ef1b73c](https://github.com/Soul-Ajay4502/pickbid/commit/ef1b73c4ce29bc433302489fedefe08eed3866a6))
* simplify theme toggle logic and remove redundant useEffect ([ad8d688](https://github.com/Soul-Ajay4502/pickbid/commit/ad8d688717aeb17d5f9860aef734a08abceb1377))


### Reverts

* sold share cards, team logos, points table → team fixtures ([#34](https://github.com/Soul-Ajay4502/pickbid/issues/34)) ([#35](https://github.com/Soul-Ajay4502/pickbid/issues/35)) ([ec34e1f](https://github.com/Soul-Ajay4502/pickbid/commit/ec34e1f96908e29d6401ba18e68e59f593ef51f1))

## [0.17.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.16.0...v0.17.0) (2026-12-16)


### Features

* implement knockout tournament structure and match resolution ([5e4e5f1](https://github.com/Soul-Ajay4502/pickbid/commit/5e4e5f1afbc065a0ef62ac801f6c4de80ea79522))

## [0.16.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.15.0...v0.16.0) (2026-12-16)


### Features

* add awards feature to league management ([32a8fd6](https://github.com/Soul-Ajay4502/pickbid/commit/32a8fd6bf2bef54afcd70007f1aa1ca22c8342bb))
* add card rights management and enhance photo handling in PlayerCard component ([2787808](https://github.com/Soul-Ajay4502/pickbid/commit/278780811958181dc4582f2de123c168980c8114))
* add code quality standards to AGENTS.md for improved development practices ([2ea73af](https://github.com/Soul-Ajay4502/pickbid/commit/2ea73af8869177ba8583210dfa9f16f22b578de3))
* add LeagueArt and LeagueFocus components for league display ([5620ecc](https://github.com/Soul-Ajay4502/pickbid/commit/5620ecceb8639d188e6b09a7e2195f2476c17d30))
* add player card styles and components ([81601e1](https://github.com/Soul-Ajay4502/pickbid/commit/81601e18ebfb339a40accd4dbcb8d424b658848d))
* **admin:** enhance mobile UI and improve component structure for better responsiveness ([9fa33e3](https://github.com/Soul-Ajay4502/pickbid/commit/9fa33e303037f1703caa6692ca9274382cb755b5))
* **chat:** enhance conversation handling and introduce sold card notifications ([26b7ad6](https://github.com/Soul-Ajay4502/pickbid/commit/26b7ad6fa854e7fb66a28a2b64016ba8998060f3))
* **chat:** implement chat functionality with support for direct and group conversations ([0b21050](https://github.com/Soul-Ajay4502/pickbid/commit/0b210500b67423230c5674de14ca8ad9151f54e9))
* **console:** implement separate console app with its own manifest and icon ([8b1965f](https://github.com/Soul-Ajay4502/pickbid/commit/8b1965f2b4c51669355c8924b2c0529ee15ff4a8))
* enhance Admin types with additional properties for leagues, users, and analytics ([c5bab90](https://github.com/Soul-Ajay4502/pickbid/commit/c5bab90cf05d326cf64c5ec614116ff8f3b983d7))
* enhance AwardCard component with improved styling and layout for better visual presentation ([7e2e19e](https://github.com/Soul-Ajay4502/pickbid/commit/7e2e19e7a27f8145df5a2587538d72d09a3574dd))
* implement activity logging for user actions across various routes ([e4769a9](https://github.com/Soul-Ajay4502/pickbid/commit/e4769a931541b4651b832b3bb5cf3245280f2650))
* refactor player token handling to use hashed tokens ([d4e22e6](https://github.com/Soul-Ajay4502/pickbid/commit/d4e22e6d44cd2e603dcb88679d0b7d120ba5b246))


### Bug Fixes

* **admin:** stop the chart's hidden table stretching the page ([5ed4a7e](https://github.com/Soul-Ajay4502/pickbid/commit/5ed4a7e04141a4a11863cacf469cd586bae76940))
* set modelName explicitly for all Sequelize models to prevent association conflicts ([83ef3bd](https://github.com/Soul-Ajay4502/pickbid/commit/83ef3bd48e51d0c264b1d07d9133a342f5f9eb06))
* update DialogContent layout to use grid for better responsiveness ([4cd869a](https://github.com/Soul-Ajay4502/pickbid/commit/4cd869ab75eb2d164f6a7ed6b313b219a9402c91))
* update Image component structure for improved rendering and maintainability ([27ed752](https://github.com/Soul-Ajay4502/pickbid/commit/27ed752c6564a2e74d7f8fc7c34550cc26545d9e))


### Documentation

* **privacy:** describe the per-account activity log ([dba6aba](https://github.com/Soul-Ajay4502/pickbid/commit/dba6aba68ecc3bbdff61a89689bed32c6384650d))

## [0.15.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.14.0...v0.15.0) (2026-11-30)


### Features

* add Tournament QR code component for sharing tournament links ([ce88844](https://github.com/Soul-Ajay4502/pickbid/commit/ce88844ae6342f9fc76ce0bd003c0f20073f2176))
* create tournament hub server-side logic ([ce88844](https://github.com/Soul-Ajay4502/pickbid/commit/ce88844ae6342f9fc76ce0bd003c0f20073f2176))
* implement tournament logic and utility functions ([ce88844](https://github.com/Soul-Ajay4502/pickbid/commit/ce88844ae6342f9fc76ce0bd003c0f20073f2176))


### Bug Fixes

* update minimum squad size to 1 in LeagueSidebar component ([10680df](https://github.com/Soul-Ajay4502/pickbid/commit/10680df944bc60f54c7f9d05485339dd365eb22a))
* update site URL handling and redirects for canonical consistency ([5033f35](https://github.com/Soul-Ajay4502/pickbid/commit/5033f35de8f5b016a8b4f6e013551a6c4e2e9f3a))

## [0.14.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.13.0...v0.14.0) (2026-11-26)


### Features

* add league-wide extended squad limits ([23a9ff3](https://github.com/Soul-Ajay4502/pickbid/commit/23a9ff39fd36879acaee28d04cfd250c84950ddc))
* add league-wide minimum and maximum squads ([dc9a80e](https://github.com/Soul-Ajay4502/pickbid/commit/dc9a80ee8946cbd864c5c73dbf3fc38a6ad2c1a5))
* add match awards system with impact points for player performance ([b4f8021](https://github.com/Soul-Ajay4502/pickbid/commit/b4f80210dc8c00ca8ddd9504e5f02c50bcfeffd7))
* add ScorerKeypad component for recording cricket scores ([c1cb52f](https://github.com/Soul-Ajay4502/pickbid/commit/c1cb52faade6537f1cbdba5fcfd17afb06cea0fb))
* add ScorerKeypad component for recording cricket scores ([09f65c9](https://github.com/Soul-Ajay4502/pickbid/commit/09f65c9478f7fac2eaac5e55c8456c75cc33e968))
* add shareable player registration form ([b8e86d6](https://github.com/Soul-Ajay4502/pickbid/commit/b8e86d61396acace315513a29272391b76a1d136))
* preview squad posters in app ([99e8911](https://github.com/Soul-Ajay4502/pickbid/commit/99e89111bec168efd27a6352bdbd3f12e4f158f7))
* update domain references to www.pickbid.online and improve SEO … ([8af0642](https://github.com/Soul-Ajay4502/pickbid/commit/8af0642b86627826b1f8a5e3a15383b3c8710d57))
* update domain references to www.pickbid.online and improve SEO handling ([af6b778](https://github.com/Soul-Ajay4502/pickbid/commit/af6b7787b2be6896b63389e4b5a9786eb16b3277))


### Bug Fixes

* clarify public path checks for registration forms ([09f65c9](https://github.com/Soul-Ajay4502/pickbid/commit/09f65c9478f7fac2eaac5e55c8456c75cc33e968))
* confirm deletes and shape regional posters ([6ca8d23](https://github.com/Soul-Ajay4502/pickbid/commit/6ca8d230b88776afed4c1cf868262c068c53c0df))
* open team details from card ([#26](https://github.com/Soul-Ajay4502/pickbid/issues/26)) ([b08cdc8](https://github.com/Soul-Ajay4502/pickbid/commit/b08cdc8b5b3000e05b860e9db013de6b16d114e5))


### Code Refactoring

* update league path checks for standalone registration ([09f65c9](https://github.com/Soul-Ajay4502/pickbid/commit/09f65c9478f7fac2eaac5e55c8456c75cc33e968))

## [0.13.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.12.0...v0.13.0) (2026-11-19)


### Features

* add bulk photo upload feature and auction change log ([f972bbd](https://github.com/Soul-Ajay4502/pickbid/commit/f972bbda89b1cbd601baf9ec4735116eb7b1877a))
* implement auction base price and reserve rule ([3e7670a](https://github.com/Soul-Ajay4502/pickbid/commit/3e7670af18175a4711a60aca7423e015a21f1b18))

## [0.12.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.11.0...v0.12.0) (2026-11-19)


### Features

* add landing showcase components and functionality ([252e623](https://github.com/Soul-Ajay4502/pickbid/commit/252e6233adcda9a970cf8c578869f6b30e0260fe))
* add player from existing accounts functionality in league sidebar ([c487257](https://github.com/Soul-Ajay4502/pickbid/commit/c487257ced4b9bf8cedc47a85804f2fa539b348b))
* add player import functionality with spreadsheet support ([25c2901](https://github.com/Soul-Ajay4502/pickbid/commit/25c29017f2efce003a25090d74c96d5ea2b0afd5))
* add team-wise payment PDF generation and enhance player document structure ([9a570a2](https://github.com/Soul-Ajay4502/pickbid/commit/9a570a20c4a6a7c7358d4d878919d52f559bbfbf))
* enhance league workspace with server-rendered data and improved animations ([58298fc](https://github.com/Soul-Ajay4502/pickbid/commit/58298fc020a1ef34ef3aaea1c4b4eaad45e7a483))
* enhance NavBar with improved accessibility and dynamic menu handling ([bbbf60f](https://github.com/Soul-Ajay4502/pickbid/commit/bbbf60f7d8d76073b0b335e070837f2ce8af333c))
* implement ball-by-ball scoring system with event logging and match state management ([3884436](https://github.com/Soul-Ajay4502/pickbid/commit/38844360efd508f5f00b00b756c00de9c78e91b1))
* implement image upload size validation and update related components ([5f96d0d](https://github.com/Soul-Ajay4502/pickbid/commit/5f96d0da6e034b8439ffd6eae6bc9462ef0f3e7f))
* implement league chrome scrolling behavior and enhance layout for desktop ([aa4298d](https://github.com/Soul-Ajay4502/pickbid/commit/aa4298d62cec354f71b049cbec897b799c40f99b))
* implement league navigation rail and sidebar ([695b6de](https://github.com/Soul-Ajay4502/pickbid/commit/695b6ded5234fb5a51b6622bbb6b0eb9ea23c74b))
* implement rewards system with badges and streak tracking ([9753627](https://github.com/Soul-Ajay4502/pickbid/commit/97536275fda3e6edbfcdfeb76bdc0ec2e8ec51fc))
* implement round-robin fixture generation and scheduling ([483c48c](https://github.com/Soul-Ajay4502/pickbid/commit/483c48c2ee005cd2755339467e3080c3fe1df9e9))
* sort teams by name for improved display in auction page ([09c75b6](https://github.com/Soul-Ajay4502/pickbid/commit/09c75b61ddf75fddb065656563e4750bc8719cdc))


### Bug Fixes

* adjust positioning of share panel for better alignment on desktop ([8fe3f10](https://github.com/Soul-Ajay4502/pickbid/commit/8fe3f10534dbffbcfc5d70fe0ee4e669adee22c2))
* conditionally render player registration progress based on roster visibility ([10e9fc9](https://github.com/Soul-Ajay4502/pickbid/commit/10e9fc98d009f29646c2dd65a0e204358e771450))
* update comments for clarity on PDF rendering process and lazy loading ([d86b10f](https://github.com/Soul-Ajay4502/pickbid/commit/d86b10ff0e23261d00d8a9bdbf8e803878f2e84a))
* update team colors to ensure visual distinction among new teams ([497aa7a](https://github.com/Soul-Ajay4502/pickbid/commit/497aa7a9410bd77415dfb9b30e5364b38dee413a))


### Code Refactoring

* streamline avatar and portrait handling for squad posters ([e5f2e88](https://github.com/Soul-Ajay4502/pickbid/commit/e5f2e88284a4b2fa1568275c59dd16e8e4864e65))

## [0.11.0](https://github.com/Soul-Ajay4502/pickbid/compare/v0.10.0...v0.11.0) (2026-09-14)


### Features

* add home link to exit projector mode and improve navigation ([d9ecbb8](https://github.com/Soul-Ajay4502/pickbid/commit/d9ecbb8e7a26043ff222f47cb326bd8bd03d468c))
* add identity proof and payment receipt functionality to player registration form ([ff0ebf2](https://github.com/Soul-Ajay4502/pickbid/commit/ff0ebf21adc4a25381ac8c310e2db0412f619950))
* add initial Vercel configuration for deployment ([e9c4108](https://github.com/Soul-Ajay4502/pickbid/commit/e9c4108f2f16c49f89c40c2a5775fb524d3e1aa5))
* add live auction functionality and UI components ([3c9663f](https://github.com/Soul-Ajay4502/pickbid/commit/3c9663ff96e1ec7e89774237d3c6eebc67248a9c))
* add player access controls for leagues ([46925d2](https://github.com/Soul-Ajay4502/pickbid/commit/46925d29ce7976e32e10fa4411a10c8e9a9c0fed))
* add player profile modal for detailed auction information ([9d3ac3d](https://github.com/Soul-Ajay4502/pickbid/commit/9d3ac3d1523ff78a0b03b40fdf892ad367d3f147))
* add projector mode for large-format display in watch mode ([6501fd4](https://github.com/Soul-Ajay4502/pickbid/commit/6501fd48202873f61caf32e3b9c5c8053de7d833))
* **admin:** implement admin login, dashboard, and league management APIs ([d2c02d4](https://github.com/Soul-Ajay4502/pickbid/commit/d2c02d43ca7f64b6e50f1f3a2bd917270315be28))
* enhance live auction functionality with improved caching and management checks ([d48632f](https://github.com/Soul-Ajay4502/pickbid/commit/d48632f02b3f52ddc86e3bdaf63401b778bb2c73))
* implement ConfirmDialog component for enhanced delete confirmations ([61b0d84](https://github.com/Soul-Ajay4502/pickbid/commit/61b0d84b73da796bc7433dde5ac13ed1896f8cae))
* implement payment confirmation for player entry fees and enhance document management ([9821f8b](https://github.com/Soul-Ajay4502/pickbid/commit/9821f8be4380b069eba5a7a28e66e9008c0a4410))
* implement player name cleaning and grouping for leaderboard functionality ([a3537c5](https://github.com/Soul-Ajay4502/pickbid/commit/a3537c58ad0a3bb47319f7640aa35e2fb37d6f3e))
* increase maximum players limit from 100 to 500 in league creation ([0ba3f8f](https://github.com/Soul-Ajay4502/pickbid/commit/0ba3f8f9418ce8109c349a942699a3b5067f73ab))
* update player limit validation to allow up to 500 players in league creation ([fcc5d83](https://github.com/Soul-Ajay4502/pickbid/commit/fcc5d834ae91b7c2e2983494936d5c5262187980))


### Bug Fixes

* enhance player registration form with self-registration mode and loading skeleton ([8c3a7f7](https://github.com/Soul-Ajay4502/pickbid/commit/8c3a7f70417e83dcacd477813477b112c2474524))
* update leaderboard and admin dashboard to rank buys by share of team's purse ([b8c65b5](https://github.com/Soul-Ajay4502/pickbid/commit/b8c65b528cb6082e159994a70f26642e43ceb07d))
* update player visibility message in league workspace ([be41d75](https://github.com/Soul-Ajay4502/pickbid/commit/be41d75bca1da5266a2601c973899080a3aa54d1))
* update polling intervals for live auction and improve cache handling ([4c6c903](https://github.com/Soul-Ajay4502/pickbid/commit/4c6c9038b031e7f2d870a3dfa42e5ec5c5e5e2a2))

## [0.10.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.9.0...v0.10.0) (2026-08-13)


### Features

* add CertificateVisual component and participation certificates feature ([af3906d](https://github.com/Soul-Ajay4502/player-card-generator/commit/af3906d6a19938cc5885a630b78dd9ffe1aa201a))
* add features and pricing pages, implement dashboard routing, and enhance llms.txt for AI assistants ([1f51b5d](https://github.com/Soul-Ajay4502/player-card-generator/commit/1f51b5dd0d9d8974495f41cf047a21f062c6a2c9))
* add participation certificates feature ([97c3e66](https://github.com/Soul-Ajay4502/player-card-generator/commit/97c3e662b99d70b07e1a1d0aa52b2c438e28f65b))
* add SeoPage component for keyword landing pages and resource articles ([7cae7d2](https://github.com/Soul-Ajay4502/player-card-generator/commit/7cae7d212f420afe9a2ddcee2c9b995abf3492e2))


### Code Refactoring

* rename Pickbid to Player Hunt across the application ([b432eab](https://github.com/Soul-Ajay4502/player-card-generator/commit/b432eabb1095ab7c6ff10acd66c8b70f0ada609e))
* rename Player Hunt to Pickbid throughout the application ([a7a8004](https://github.com/Soul-Ajay4502/player-card-generator/commit/a7a800406e7796fd19ac35d3e5e4581338e1f859))

## [0.9.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.8.1...v0.9.0) (2026-08-10)


### Features

* add league ledger functionality with CRUD operations ([51d48ea](https://github.com/Soul-Ajay4502/player-card-generator/commit/51d48eae76672b5703f87208510b800f9d08d2cc))
* enhance SponsorsMarquee3D with improved styling and layout adjustments ([6029fda](https://github.com/Soul-Ajay4502/player-card-generator/commit/6029fdae637f97f7126981ee84e9c8135e272b1f))
* implement 3D wall marquee for sponsors with responsive layout and improved visuals ([046c96f](https://github.com/Soul-Ajay4502/player-card-generator/commit/046c96f308d94682390809b46df10ba8173fb4f6))

## [0.8.1](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.8.0...v0.8.1) (2026-07-27)


### Bug Fixes

* adjust Share & Export menu positioning for better mobile compatibility ([89cca6d](https://github.com/Soul-Ajay4502/player-card-generator/commit/89cca6deba6a544a8d55a2e133f120e5430aff8a))
* optimize backdrop-filter usage and adjust transparency for better performance ([2aef430](https://github.com/Soul-Ajay4502/player-card-generator/commit/2aef430fae4e256334f78c3abd541290a4dc5d10))
* optimize memory usage in Landing and BlurFade components ([1c85e9e](https://github.com/Soul-Ajay4502/player-card-generator/commit/1c85e9e6970f05f3b72c92b1146541123d969960))

## [0.8.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.7.0...v0.8.0) (2026-07-21)


### Features

* implement custom login page and update sign-in flow to handle CSRF tokens ([dec8ba4](https://github.com/Soul-Ajay4502/player-card-generator/commit/dec8ba4718b93ed962fc9ca54a837334c1d16f5b))


### Bug Fixes

* update release-please workflow to trigger on main branch instead of release ([2b93909](https://github.com/Soul-Ajay4502/player-card-generator/commit/2b9390975574bb737ff0a19aa6cad6842551f755))
* update release-please workflow to trigger on release branch instead of main ([7e1c4c4](https://github.com/Soul-Ajay4502/player-card-generator/commit/7e1c4c44c8853d15c5ea03769a8f0fe4ee7a39b5))

## [0.7.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.6.0...v0.7.0) (2026-07-20)


### Features

* add confetti component for celebratory effects ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* add full-screen photo lightbox for player images ([c2d8566](https://github.com/Soul-Ajay4502/player-card-generator/commit/c2d8566d2616cf7b87f6e7bbea3c6ff60c7fd31d))
* add league authorization logic for co-organizers ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* add utility functions for formatting and WhatsApp sharing ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* create LeagueCoOrganizer model for managing co-organizers ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* enhance HomeDashboard to support co-organizing leagues ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* enhance proxy to support link-preview crawlers and public image paths ([950953f](https://github.com/Soul-Ajay4502/player-card-generator/commit/950953f63be72d5f6f6b6509eaafba7f35dde7ee))
* extend store functionality to handle co-organizer operations ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* implement PlayerSearchPicker for searching existing players ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* update PlayerForm to include player's email for account linking ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))
* update types to include CoOrganizer interface ([33b70aa](https://github.com/Soul-Ajay4502/player-card-generator/commit/33b70aa2b455901fd25db2dd68ab81316155b9b2))


### Bug Fixes

* let link-preview crawlers read league OG metadata ([cb178c0](https://github.com/Soul-Ajay4502/player-card-generator/commit/cb178c06acdd79d470c371cd66df78d239963727))
* update playerUserId assignment to use session user ID if available ([801596e](https://github.com/Soul-Ajay4502/player-card-generator/commit/801596e1d62ddcbeb3e6bc3b3e2138d5cb76530d))

## [0.6.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.5.0...v0.6.0) (2026-07-15)


### Features

* add Auction Wrapped recap and poster generation ([10fd583](https://github.com/Soul-Ajay4502/player-card-generator/commit/10fd583d34b0f7b56367133c66d3910e052d46e3))
* add sponsor management and display features ([723193c](https://github.com/Soul-Ajay4502/player-card-generator/commit/723193c6deed11a96eb693553b986f8b352ad435))

## [0.5.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.4.0...v0.5.0) (2026-07-08)


### Features

* enhance immersive experience and add HoloCard component ([239546e](https://github.com/Soul-Ajay4502/player-card-generator/commit/239546e31c2d5192909ef320b5fe8a9ab053290e))

## [0.4.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.3.0...v0.4.0) (2026-07-07)


### Features

* add animated shiny text component ([6e1d568](https://github.com/Soul-Ajay4502/player-card-generator/commit/6e1d5686c392eb5aa40f2181b9f4ce65b3be1c3a))
* add platform stats retrieval function and type definition ([6e1d568](https://github.com/Soul-Ajay4502/player-card-generator/commit/6e1d5686c392eb5aa40f2181b9f4ce65b3be1c3a))
* create border beam component for dynamic border animations ([6e1d568](https://github.com/Soul-Ajay4502/player-card-generator/commit/6e1d5686c392eb5aa40f2181b9f4ce65b3be1c3a))
* implement number ticker component for animated number display ([6e1d568](https://github.com/Soul-Ajay4502/player-card-generator/commit/6e1d5686c392eb5aa40f2181b9f4ce65b3be1c3a))
* introduce blur fade component for animated transitions ([6e1d568](https://github.com/Soul-Ajay4502/player-card-generator/commit/6e1d5686c392eb5aa40f2181b9f4ce65b3be1c3a))
* update bento grid styles for improved aesthetics ([6e1d568](https://github.com/Soul-Ajay4502/player-card-generator/commit/6e1d5686c392eb5aa40f2181b9f4ce65b3be1c3a))

## [0.3.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.2.2...v0.3.0) (2026-07-07)


### Features

* implement DiscoverClient component for league discovery and joining ([80f2eaf](https://github.com/Soul-Ajay4502/player-card-generator/commit/80f2eaffe695d9f403679880b63affc410958a73))


### Code Refactoring

* update project name from PickIt to Pickbid across all files ([89398c5](https://github.com/Soul-Ajay4502/player-card-generator/commit/89398c57413caa7cad811216b22c8bd6f1495d58))

## [0.2.2](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.2.1...v0.2.2) (2026-06-24)


### Code Refactoring

* rename project from Cricket Cards to PickIt and update related files ([cf073c1](https://github.com/Soul-Ajay4502/player-card-generator/commit/cf073c1e5af572c9c482c430b39d3f27bf3a8dc9))

## [0.2.1](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.2.0...v0.2.1) (2026-06-23)


### Code Refactoring

* update README and add llms.txt for project documentation an… ([59780f4](https://github.com/Soul-Ajay4502/player-card-generator/commit/59780f4cf81170252e576307e6382c9887fc601b))
* update README and add llms.txt for project documentation and setup instructions ([bc8ffc7](https://github.com/Soul-Ajay4502/player-card-generator/commit/bc8ffc71b59f85ee98060686ebfa89e16af50646))

## [0.2.0](https://github.com/Soul-Ajay4502/player-card-generator/compare/v0.1.0...v0.2.0) (2026-06-23)


### Features

* add @types/pg for TypeScript support and update Sequelize dialect options ([8d96ed9](https://github.com/Soul-Ajay4502/player-card-generator/commit/8d96ed949e470d90492b2ea1f0947623e0218105))
* add error boundary component for handling unexpected errors ([202bc99](https://github.com/Soul-Ajay4502/player-card-generator/commit/202bc99f39b7195a34514b91248fabc1d448252b))
* add release-please configuration and manifest files for automated releases ([2c0fa5d](https://github.com/Soul-Ajay4502/player-card-generator/commit/2c0fa5de7bd8bb1bd3d7d0e1d5d34c21036e1d0f))
* add SEO configuration, squad poster generation, team officials management, and WhatsApp notifications ([15b72e9](https://github.com/Soul-Ajay4502/player-card-generator/commit/15b72e9af384fb01b469a5509290e41bd59d26a4))
* add team detail page with player stats and contact management ([8fac2f3](https://github.com/Soul-Ajay4502/player-card-generator/commit/8fac2f3996b2d4aaea10e9f23a1c99f4cd67d9db))
* implement ReproWatch component with player card display and responsive layout ([498657d](https://github.com/Soul-Ajay4502/player-card-generator/commit/498657d59a0666b1db6e6f950c32c00e69354f61))
* implement squad PDF generation and team roster download functionality ([cb7e2d2](https://github.com/Soul-Ajay4502/player-card-generator/commit/cb7e2d23b97820d52c28a2a72fc19b091e9f6d6f))
* update PlayerCard component to improve responsiveness with max-width styling ([5b68d5f](https://github.com/Soul-Ajay4502/player-card-generator/commit/5b68d5f3fd3e7e612bf17d5544b863b8be66b907))


### Bug Fixes

* adjust card display properties in AuctionPage for better alignment and scaling ([58cbed5](https://github.com/Soul-Ajay4502/player-card-generator/commit/58cbed5c0c6af1f3725789578bc56e1fb5fe7659))
* adjust card layout properties for better scaling and overflow handling ([5321b80](https://github.com/Soul-Ajay4502/player-card-generator/commit/5321b8020cf53e8ddb9bde5d088c7b62a5f2f6c5))
* adjust font size for better readability in AuctionPage ([3e93ab4](https://github.com/Soul-Ajay4502/player-card-generator/commit/3e93ab4727fe4497387d9c1ad7a55e4ae77cb25e))
* extend NextAuth session type to include user ID ([cb7e2d2](https://github.com/Soul-Ajay4502/player-card-generator/commit/cb7e2d23b97820d52c28a2a72fc19b091e9f6d6f))
* update button text and adjust font size for better accessibility in HomePage ([925d310](https://github.com/Soul-Ajay4502/player-card-generator/commit/925d31068ed3d82542d356473eb6b8dfa9c2413d))
* update NavBar to display nav links on all screen sizes ([768d2cf](https://github.com/Soul-Ajay4502/player-card-generator/commit/768d2cfe5297ee2e5d97e325ef5579af584f717b))


### Code Refactoring

* migrate data storage from Redis to Sequelize ORM ([cb7e2d2](https://github.com/Soul-Ajay4502/player-card-generator/commit/cb7e2d23b97820d52c28a2a72fc19b091e9f6d6f))
