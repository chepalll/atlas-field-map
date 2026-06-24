// water-data.js — approximate named-sea anchor points and conventional sea-boundary
// polylines. APPROXIMATE by design (brief §6.6): extents/boundaries are simplified and
// sea names are hover/tap-only. t = tier (1 ocean, 2/3 seas) controls nothing here beyond
// authoring grouping; nearest-anchor lookup uses x/y (lon/lat).
export const SEAS = [
 {n:'NORTH PACIFIC OCEAN',y:25,x:-170,t:1},{n:'SOUTH PACIFIC OCEAN',y:-30,x:-128,t:1},
 {n:'NORTH ATLANTIC OCEAN',y:33,x:-43,t:1},{n:'SOUTH ATLANTIC OCEAN',y:-30,x:-15,t:1},
 {n:'INDIAN OCEAN',y:-28,x:80,t:1},{n:'ARCTIC OCEAN',y:80,x:-25,t:1},{n:'SOUTHERN OCEAN',y:-56,x:90,t:1},
 {n:'Mediterranean Sea',y:35,x:18,t:2},{n:'Caribbean Sea',y:14,x:-75,t:2},{n:'Gulf of Mexico',y:25,x:-90,t:2},
 {n:'Caspian Sea',y:42,x:50.5,t:2},{n:'Black Sea',y:43.5,x:34,t:2},{n:'Red Sea',y:20,x:38,t:2},
 {n:'Arabian Sea',y:15,x:64,t:2},{n:'Bay of Bengal',y:14,x:88,t:2},{n:'South China Sea',y:13,x:115,t:2},
 {n:'Sea of Japan',y:40,x:135,t:2},{n:'Bering Sea',y:58,x:-178,t:2},{n:'North Sea',y:56,x:3.5,t:2},
 {n:'Baltic Sea',y:58,x:20,t:2},{n:'Hudson Bay',y:59,x:-86,t:2},{n:'Coral Sea',y:-15,x:152,t:2},
 {n:'Tasman Sea',y:-38,x:159,t:2},{n:'Philippine Sea',y:18,x:132,t:2},{n:'Sea of Okhotsk',y:53,x:150,t:2},
 {n:'East China Sea',y:29,x:125,t:3},{n:'Andaman Sea',y:10,x:96,t:3},{n:'Persian Gulf',y:27,x:51,t:3},
 {n:'Gulf of Aden',y:12,x:47,t:3},{n:'Gulf of Guinea',y:2,x:3,t:3},{n:'Norwegian Sea',y:68,x:2,t:3},
 {n:'Barents Sea',y:74,x:40,t:3},{n:'Greenland Sea',y:75,x:-7,t:3},{n:'Labrador Sea',y:58,x:-52,t:3},
 {n:'Gulf of Alaska',y:55,x:-145,t:3},{n:'Bay of Biscay',y:45,x:-5,t:3},{n:'Adriatic Sea',y:43,x:15,t:3},
 {n:'Aegean Sea',y:38,x:25,t:3},{n:'Java Sea',y:-5,x:111,t:3},{n:'Mozambique Channel',y:-18,x:41,t:3},
 {n:'Gulf of Carpentaria',y:-14,x:139,t:3}
];
export const SEABOUNDS = [
 [[20,-34.8],[20,-55]],[[146.5,-43.6],[146.5,-55]],[[-67,-55.8],[-67,-60]],[[-169,65.5],[-169,67]],
 [[-42,60],[-22,65],[-13,65],[-5,59]],[[-5.6,35.9],[-5.3,36.1]],[[26,40],[29.1,41.2]],[[43.2,12.4],[43.6,12.7]],
 [[56,26.3],[56.7,26.9]],[[-65,18.3],[-63,16],[-61,13],[-60.5,10.7]],[[10.6,57.7],[12.7,55.6]],[[1.4,51],[2,51.2]]
];
