/*
 * defaultPlan.js
 * The training plan a brand-new install starts with (exported from the app,
 * data version 2; storage.js migrates it). Saved data is never replaced by it.
 */
(function (RWT) {
  'use strict';
  RWT.DEFAULT_PLAN = {
    "app": "RandomWorkoutTimer",
    "version": 2,
    "trainings": [
      {
        "id": "tr_mxvzt2wbmp1zy3",
        "name": "A nap",
        "color": "#22c55e",
        "transitionSec": 5,
        "nextTrainingId": "",
        "exercises": [
          {
            "id": "ex_mxvztsinvxddwo",
            "name": "Csípőemelés tenyér- és farizom-összeszorítással",
            "description": "Hanyatt fekvés, felhúzott lábakkal, talpak a talajon.\n\nA csípő enyhe, körülbelül 5–10 cm-es megemelése.\n\nA csípőemeléssel egyidejűleg a tenyerek és a farizmok erőteljes összeszorítása.\n\nVisszatérés a kiinduló helyzetbe.",
            "color": "#22c55e",
            "workValue": 5,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 8,
            "prepSec": 10,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 1,
                "max": 4
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": true,
                "min": 1,
                "max": 3
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": true,
              "min": 5,
              "max": 8
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": true,
              "readDescription": true
            }
          },
          {
            "id": "ex_mxw0krza1xachr",
            "name": "Állérintés és hátraülés nyújtással",
            "description": "Négykézláb helyzet, lábfejek nyújtva, karok vállszélességben.\n\nAz áll talajhoz közelítése, miközben a karok könyökben kifelé hajlanak.\n\nVisszatérés a kiinduló helyzetbe.\n\nA fenék leengedése a vádlikra, a fej előrehajtása, a has irányába.\n\nA karok a talajon maradnak, előrenyújtott helyzetben.\n\nVisszatérés négykézláb helyzetbe.",
            "color": "#14b8a6",
            "workValue": 5,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 10,
            "prepSec": 10,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": true,
              "readDescription": true
            }
          },
          {
            "id": "ex_mxw0mpnh8tekdt",
            "name": "Nyaknyújtás falnál",
            "description": "Törökülésben ülés, háttal a falnak.\n\nA derék szorosan a falnak támaszkodik.\n\nA karok a falhoz simulva, fej fölé nyújtva.\n\nA nyak ellazítása, majd a fej előrehajtása, az állat a mellkas irányába közelítve.\n\nVisszatérés a kiinduló helyzetbe.",
            "color": "#3b82f6",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 3,
            "reps": 10,
            "prepSec": 20,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": true,
              "readDescription": true
            }
          },
          {
            "id": "ex_mxw0oozlmcmflj",
            "name": "Hóangyal gyakorlat",
            "description": "Hanyatt fekvés a talajon.\n\nA karok és a lábak egyidejű széttárása, illetve kinyújtása.\n\nA végtagok egyidejű visszazárása.\n\nA mozdulat folyamatos, összehangolt végrehajtása.",
            "color": "#6366f1",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 3,
            "reps": 10,
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": false,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": true,
              "readDescription": false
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
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": true,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": false,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": true,
              "readDescription": false
            }
          }
        ],
        "createdAt": "2026-12-20T15:20:21.995Z",
        "updatedAt": "2026-12-20T15:48:41.301Z"
      },
      {
        "id": "tr_mxw0r5du2j69ql",
        "name": "EXTRA – IDEGMOBILIZÁLÁS",
        "color": "#ef4444",
        "transitionSec": 0,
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
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": false,
              "readDescription": false
            }
          }
        ],
        "createdAt": "2026-12-20T15:46:51.522Z",
        "updatedAt": "2026-12-20T19:14:44.427Z"
      },
      {
        "id": "tr_mxw0tjgytoqtfp",
        "name": "B - nap",
        "color": "#eab308",
        "transitionSec": 0,
        "nextTrainingId": "",
        "exercises": [
          {
            "id": "ex_mxw5xhxftfw413",
            "name": "Jobbra-balra fordulás, kar- és lábkeresztezéssel",
            "description": "Hanyatt fekvés a talajon.\n\nJobbra fordulás közben a jobb kar és a jobb láb keresztezi a test középvonalát.\n\nA fordulás irányába eső kar kerül felülre a keresztezés során.\n\nVisszatérés hanyatt fekvő helyzetbe.\n\nA gyakorlat megismétlése balra fordulással, a bal kar és a bal láb keresztezésével.",
            "color": "#ef4444",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 20,
            "prepSec": 10,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 5,
              "max": 7
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": false,
              "readDescription": false
            }
          },
          {
            "id": "ex_mxw5ze1lp32yja",
            "name": "Hason fekvő kar- és lábmozgatás",
            "description": "Hason fekvés, karok és lábak kinyújtva, homlok a talajon.\nMindkét láb térdből történő behajlítása.\nEzzel egyidejűleg a karok a földön csúszva a mellkas magasságáig  fekvőtámasz tartásba csúsznak .\nA lábak visszaengedése, közben a karok előrenyújtása a kiinduló helyzetbe.",
            "color": "#f97316",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 10,
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": false,
              "readDescription": false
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
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": false,
              "readDescription": false
            }
          },
          {
            "id": "ex_mxw69ra6eiq7qk",
            "name": "Jobbra-balra fordulás falnál, könyökhajlítással",
            "description": "Fal felé fordulva állás, nyitott tenyerek a falnak támasztva, karok kinyújtva.\nTekintet előre irányul.\nA fej és a tekintet jobbra fordítása, amennyire kényelmesen lehetséges.\nA kezek, könyökök és vállak közben nem mozdulnak.\nA jobbra fordított fejtartás megtartása mellett a könyökök kifelé hajlítása, a fülek közelítése a kezekhez.\nA karok ismételt kinyújtása, majd a fej visszafordítása középre.\nA gyakorlat végrehajtása a másik oldalra is.",
            "color": "#ec4899",
            "workValue": 4,
            "workUnit": "seconds",
            "sets": 2,
            "reps": 20,
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": true,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": false,
              "readDescription": false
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
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": false,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": false,
              "readDescription": false
            }
          },
          {
            "id": "ex_mxw6d36691kk68",
            "name": "Lábfej visszanyomása",
            "description": " lábfej visszafelé történő mozgatása, kontrollált nyomással.",
            "color": "#ef4444",
            "workValue": 3,
            "workUnit": "seconds",
            "sets": 6,
            "reps": 10,
            "prepSec": 0,
            "intervals": {
              "before": {
                "enabled": true,
                "min": 9,
                "max": 15
              },
              "after": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "between": {
                "enabled": false,
                "min": 9,
                "max": 15
              },
              "setRest": {
                "enabled": false,
                "min": 30,
                "max": 60
              }
            },
            "workExtra": {
              "enabled": false,
              "min": 3,
              "max": 7
            },
            "metronome": {
              "enabled": false,
              "bpm": 60
            },
            "media": {
              "audioSource": "none",
              "audioUrl": "",
              "audioFileId": "",
              "audioFileName": "",
              "audioDuringWorkout": true,
              "videoUrl": ""
            },
            "voice": {
              "announce": false,
              "readDescription": false
            }
          }
        ],
        "createdAt": "2026-12-20T15:48:43.090Z",
        "updatedAt": "2026-12-20T19:14:16.608Z"
      },
      {
        "id": "tr_mxw0tvwg9cgtzu",
        "name": "A nap + ",
        "color": "#14b8a6",
        "transitionSec": 0,
        "nextTrainingId": "tr_mxw0r5du2j69ql",
        "exercises": [],
        "createdAt": "2026-12-20T15:48:59.200Z",
        "updatedAt": "2026-12-20T15:49:12.715Z"
      },
      {
        "id": "tr_mxw6e49jhw7vt4",
        "name": "B nap +",
        "color": "#ef4444",
        "transitionSec": 0,
        "nextTrainingId": "tr_mxw0r5du2j69ql",
        "exercises": [],
        "createdAt": "2026-12-20T18:24:41.239Z",
        "updatedAt": "2026-12-20T19:14:33.363Z"
      }
    ],
    "settings": {
      "theme": "light",
      "lang": "hu",
      "voice": {
        "uri": "",
        "rate": 1.2
      },
      "sounds": {
        "work": "whistle",
        "rest": "boxing",
        "finish": "gong",
        "volume": 0.9
      },
      "countdownBeeps": true,
      "vibrate": true
    }
  };
})((window.RWT = window.RWT || {}));
