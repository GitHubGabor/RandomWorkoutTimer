/*
 * defaultPlan.js
 * The training plan a brand-new install starts with (data version 4).
 * Saved data is never replaced by it.
 */
(function (RWT) {
  'use strict';
  RWT.DEFAULT_PLAN = {
    "app": "RandomWorkoutTimer",
    "version": 4,
    "trainings": [
      {
        "id": "tr_mxvzt2wbmp1zy3",
        "name": "A nap",
        "color": "#22c55e",
        "nextTrainingId": "",
        "exercises": [
          {
            "id": "ex_mxw0krza1xachr",
            "name": "Állérintés és hátraülés nyújtással",
            "description": "Négykézláb helyzet, lábfejek nyújtva, karok vállszélességben.\nAz áll talajhoz közelítése, miközben a karok könyökben kifelé hajlanak.\nVisszatérés a kiinduló helyzetbe.\nA fenék leengedése a vádlikra, a fej előrehajtása, a has irányába.\nA karok a talajon maradnak, előrenyújtott helyzetben.\nVisszatérés négykézláb helyzetbe.",
            "color": "#14b8a6",
            "workValue": 6,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 10,
            "prepSec": 15,
            "setRestSec": 20,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxvztsinvxddwo",
            "name": "Csípőemelés tenyér- és farizom-összeszorítással",
            "description": "Hanyatt fekvés, felhúzott lábakkal, talpak a talajon.\nA csípő enyhe, körülbelül 5–10 cm-es megemelése.\nA csípőemeléssel egyidejűleg a tenyerek és a farizmok erőteljes összeszorítása.\nVisszatérés a kiinduló helyzetbe.",
            "color": "#22c55e",
            "workValue": 6,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 8,
            "prepSec": 10,
            "setRestSec": 20,
            "workExtra": {
              "enabled": true,
              "min": 5,
              "max": 8
            },
            "repRest": {
              "enabled": true,
              "min": 5,
              "max": 8
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw0mpnh8tekdt",
            "name": "Törökülésben Nyaknyújtás falnál",
            "description": "Törökülésben ülés, háttal a falnak.\nA derék szorosan a falnak támaszkodik.\nA karok a falhoz simulva, fej fölé nyújtva.\nA nyak ellazítása, majd a fej előrehajtása, az állat a mellkas irányába közelítve.\nVisszatérés a kiinduló helyzetbe.",
            "color": "#3b82f6",
            "workValue": 2,
            "workUnit": "seconds",
            "sets": 3,
            "reps": 10,
            "prepSec": 20,
            "setRestSec": 15,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw0oozlmcmflj",
            "name": "Hóangyal gyakorlat",
            "description": "Hanyatt fekvés a talajon.\nA karok és a lábak egyidejű széttárása, illetve kinyújtása.\nA végtagok egyidejű visszazárása.\nA mozdulat folyamatos, összehangolt végrehajtása.",
            "color": "#6366f1",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 3,
            "reps": 10,
            "prepSec": 20,
            "setRestSec": 10,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxz8y0p9j6mn5a",
            "name": "Hasonfekvésben felnézni",
            "description": "Hasonfekve felnézni előre majd homlokot lerakni vissza a földre",
            "color": "#ef4444",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 3,
            "reps": 10,
            "prepSec": 10,
            "setRestSec": 20,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 3,
              "max": 8
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw0osubzv8tze",
            "name": "Talpmasszázs",
            "description": "A talpak masszírozása, egyenletes nyomással.",
            "color": "#a855f7",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 3,
            "reps": 10,
            "prepSec": 5,
            "setRestSec": 0,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          }
        ],
        "createdAt": "2026-12-20T15:20:21.995Z",
        "updatedAt": "2026-12-23T19:57:49.678Z"
      },
      {
        "id": "tr_mxw0r5du2j69ql",
        "name": "EXTRA – IDEGMOBILIZÁLÁS",
        "color": "#ef4444",
        "nextTrainingId": "",
        "exercises": [
          {
            "id": "ex_mxw0rijnqkncsl",
            "name": "Ülő helyzetű nyak- és lábideg-mobilizálás",
            "description": "Ülő helyzet, lábak a levegőben.\nA kezek a térdek mellett, az ülőfelületen támaszkodnak.\nA hát és a nyak előregörbítése.\nA jobb láb térdben történő kinyújtása, a lábfej hátrafeszítésével.\nA láb visszaengedése, közben a fej és a nyak felemelése, tekintet előre-felfelé irányítása.",
            "color": "#ef4444",
            "workValue": 4,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 10,
            "prepSec": 10,
            "setRestSec": 0,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          }
        ],
        "createdAt": "2026-12-20T15:46:51.522Z",
        "updatedAt": "2026-12-22T18:04:21.424Z"
      },
      {
        "id": "tr_mxw0tjgytoqtfp",
        "name": "B - nap",
        "color": "#eab308",
        "nextTrainingId": "",
        "exercises": [
          {
            "id": "ex_mxw5xhxftfw413",
            "name": "Jobbra-balra fordulás, kar- és lábkeresztezéssel",
            "description": "Hanyatt fekvés a talajon.\nJobbra fordulás közben a jobb kar és a jobb láb keresztezi a test középvonalát.\nA fordulás irányába eső kar kerül felülre a keresztezés során.\nVisszatérés hanyatt fekvő helyzetbe.\nA gyakorlat megismétlése balra fordulással, a bal kar és a bal láb keresztezésével.",
            "color": "#ef4444",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 20,
            "prepSec": 10,
            "setRestSec": 20,
            "workExtra": {
              "enabled": false,
              "min": 5,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw5ze1lp32yja",
            "name": "Hason fekvésben kar- és lábmozgatás",
            "description": "Hason fekvés, karok és lábak kinyújtva, homlok a talajon.\nMindkét láb térdből történő behajlítása.\nEzzel egyidejűleg a karok a földön csúszva a mellkas magasságáig fekvőtámasz tartásba csúsznak.\nA lábak visszaengedése, közben a karok előrenyújtása a kiinduló helyzetbe.",
            "color": "#f97316",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 10,
            "prepSec": 10,
            "setRestSec": 20,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw676yj85upya",
            "name": "Hasprés karok előrenyújtásával",
            "description": "Hanyatt fekvés, felhúzott térdekkel, talpak a talajon.\nKarok a test mellett, tenyerek lefelé néznek.\nHaspréssel a fej és a vállak megemelése, tekintet a has irányába.\nA karok elemelése a talajról, nyújtás a bokák irányába.\nA fej, a vállak és a karok visszaengedése a talajra.",
            "color": "#eab308",
            "workValue": 4,
            "workUnit": "seconds",
            "sets": 3,
            "reps": 10,
            "prepSec": 10,
            "setRestSec": 20,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw69ra6eiq7qk",
            "name": "Jobbra-balra fordulás falnál, könyökhajlítással",
            "description": "Fal felé fordulva állás, nyitott tenyerek a falnak támasztva, karok kinyújtva.\nTekintet előre irányul.\nA fej és a tekintet jobbra fordítása, amennyire kényelmesen lehetséges.\nA kezek, könyökök és vállak közben nem mozdulnak.\nA jobbra fordított fejtartás megtartása mellett a könyökök kifelé hajlítása, a fülek közelítése a kezekhez.\nA karok ismételt kinyújtása, majd a fej visszafordítása középre.\nA gyakorlat végrehajtása a másik oldalra is.",
            "color": "#ec4899",
            "workValue": 5,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 20,
            "prepSec": 10,
            "setRestSec": 20,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw69twkebqyk0",
            "name": "Hátmasszázs",
            "description": "",
            "color": "#ff0080",
            "workValue": 2,
            "workUnit": "seconds",
            "sets": 6,
            "reps": 10,
            "prepSec": 10,
            "setRestSec": 0,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxw6d36691kk68",
            "name": "Lábfej visszanyomása",
            "description": "A lábfej visszafelé történő mozgatása, kontrollált nyomással.",
            "color": "#ef4444",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 6,
            "reps": 10,
            "prepSec": 10,
            "setRestSec": 0,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 9,
              "max": 15
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          }
        ],
        "createdAt": "2026-12-20T15:48:43.090Z",
        "updatedAt": "2026-12-22T18:56:37.854Z"
      },
      {
        "id": "tr_mxzu3nfabzi23q",
        "name": "JOBB - Reggel - A.",
        "color": "#76afb0",
        "nextTrainingId": "",
        "exercises": [
          {
            "id": "ex_mxzu4gv8l72ghy",
            "name": "Jobb fül Metronóm",
            "description": "",
            "color": "#3b82f6",
            "workValue": 70,
            "workUnit": "seconds",
            "sets": 1,
            "reps": 1,
            "prepSec": 5,
            "setRestSec": 5,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 3,
              "max": 8
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          },
          {
            "id": "ex_mxzu6c1j620elh",
            "name": "Jobb szembe - világítás 6x7",
            "description": "",
            "color": "#6366f1",
            "workValue": 14,
            "workUnit": "seconds",
            "sets": 1,
            "reps": 1,
            "prepSec": 5,
            "setRestSec": 5,
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "repRest": {
              "enabled": false,
              "min": 3,
              "max": 8
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoSource": "none",
              "videoUrl": "",
              "videoFileId": "",
              "videoFileName": ""
            }
          }
        ],
        "createdAt": "2026-12-23T07:51:42.166Z",
        "updatedAt": "2026-12-23T07:58:17.670Z"
      }
    ],
    "settings": {
      "theme": "light",
      "lang": "hu",
      "voice": {
        "uri": "",
        "rate": 1.9,
        "nameFirstSet": true,
        "nameEverySet": true,
        "readDescription": true,
        "announceRest": true,
        "announceNext": true
      },
      "sounds": {
        "work": "whistle",
        "rest": "boxing",
        "finish": "gong",
        "volume": 0.9
      },
      "countdownBeeps": true,
      "vibrate": true,
      "template": {
        "workExtra": false,
        "repRest": false
      },
      "sound": true,
      "metronome": {
        "enabled": true,
        "bpm": 60,
        "accent": 4
      }
    }
  };
})((window.RWT = window.RWT || {}));
