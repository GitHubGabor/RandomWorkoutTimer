# Random Workout Timer – rövid súgó

## Fogalmak

| Szó | Jelentés | Példa |
|---|---|---|
| **Edzés** | Gyakorlatok sorozata egy alkalomra | „Láb nap”, „A edzés” |
| **Gyakorlat** | Egy mozdulat a saját beállításaival | Csípőemelés |
| **Sorozat** | Ismétlések egy blokkja | 3 sorozat |
| **Ismétlés** | A mozdulat egyszeri elvégzése | 10 ismétlés sorozatonként |

## Képernyők

- **Tervezés:** itt hozod létre és állítod be az edzéseket és a gyakorlatokat.
- **Edzés:** nagy időzítő a végrehajtáshoz.
- **Fent jobbra:** 🌙/☀️ világos vagy sötét mód, zászló a nyelvhez (magyar, angol, német), ⚙ beállítások.

## 1. Edzés létrehozása

1. Kattints a **+ Új edzés** csempére.
2. Adj neki nevet, és válassz **csempeszínt**.
3. *Utána következik*: ha kiválasztasz egy másik edzést, az ez után automatikusan elindul (**edzések összefűzése**). Így például „Bemelegítés → Láb nap → Nyújtás” egy menetben lefut.

## 2. Gyakorlat hozzáadása

A lista alatt három gomb van:

- **+ Új gyakorlat**: üres gyakorlat (a ⚙ Beállításokban megadott alapbeállításokkal).
- **+ Meglévő gyakorlat hozzáadása…**: legördülő lista az összes edzés gyakorlataiból. A kiválasztott gyakorlat **másolatként** kerül az edzés végére.
- **💾 Edzésterv mentése**: ment, és összecsukja a szerkesztőt.

A gyakorlat mezői:

| Szekció | Mire való |
|---|---|
| **Gyakorlat** | A név, a csempe színe és a leírás. |
| **Időzítés** | **Felkészülési idő**: fix szünet a gyakorlat előtt (az első előtt is), közben hangzik el a felolvasás. Utána: munkaidő, ismétlés sorozatonként, sorozatok. **Pihenő a sorozatok között**: fix idő minden sorozat után, kivéve az utolsót. |
| **Véletlen időzítők** | Kettő van, mindkettő be/ki kapcsolható. A min.–max. érték csak bekapcsolva látszik. **Véletlen munkaidő**: minden ismétlés munkaidejéhez véletlen extra másodperc adódik (pl. tartás). **Véletlen pihenő**: csak egy sorozaton belül, két ismétlés között. |
| **Zene és videó** | Zene (saját fájl, hangfelvétel vagy link). **Videó**: YouTube/Vimeo link, vagy saját videófájl a telefonról/gépről (offline is megy). |

A változások **automatikusan mentődnek**. A felolvasást és a metronómot a ⚙ Beállításokban állítod, minden edzésre egyszerre.

A gyakorlat csempéjén:

- **⠿** fogd meg és húzd: így rendezed át a sorrendet (telefonon is). Billentyűzettel: fókusz a ⠿-n, majd ↑ / ↓.
- **▶** csak ez a gyakorlat indul el.
- **🗑** törlés („Biztosan törlöd?” kérdés után).

## Hogyan épül fel egy gyakorlat?

```
FELKÉSZÜLÉS (fix, felolvasás)
→ MUNKA (+ véletlen munkaidő) → PIHENŐ (véletlen) → MUNKA … → MUNKA (sorozat utolsó ismétlése)
→ SOROZAT PIHENŐ (fix)
→ következő sorozat …
```

- A **véletlen pihenő** csak két ismétlés között van: az első előtt, az utolsó után nincs, és a sorozat pihenőhöz sem adódik hozzá.
- A **sorozat pihenő** mindig fix, nincs benne véletlen rész.
- A munka, a metronóm és a munka hangjelzése **mindig megvárja a felolvasás végét**. Ha nincs pihenő két sorozat között, a név felolvasása alatt FIGYELJ felirat látszik.

## 3. Edzés futtatása

1. Nyomd meg az **▶ Edzés indítása** gombot, majd a **START** gombot.
2. A színek jelentése:

| Szín | Fázis |
|---|---|
| Türkiz | KÉSZÜLJ (felkészülés a gyakorlat előtt) |
| Piros | MUNKA |
| Kék | PIHENŐ |
| Sötétkék | SOROZAT PIHENŐ |
| Lila | FIGYELJ (felolvasás, a munka utána indul) |
| Zöld | VÉGE |

3. A gombok:
   - **SZÜNET / FOLYTATÁS**: a hátralévő idő pontosan megmarad.
   - **Következő: …**: a gomb felirata mutatja, mi jön (pl. „Következő: Pihenő” vagy „Következő: Hóangyal gyakorlat”). Minden nyomás egy lépést ugrik előre: ismétlés, pihenő vagy gyakorlat. Az átugrott ismétlés elvégzettnek számít, a haladás ehhez igazodik.
   - **‹ és ›** a gyakorlat neve mellett: ugrás az előző vagy a következő gyakorlat elejére. Szünet alatt is működik. Az átugrott gyakorlat nem számít elvégzettnek, a visszaléptetett elölről indul.
   - **Metronóm: be / ki**: azonnal hat, és a Beállításokban is átáll.
   - **ÚJRAINDÍTÁS**: elölről kezdi.
   - **STOP**: megerősítés után leáll.
4. Számítógépen: **Szóköz** = szünet / folytatás, **N** = következő lépés.
5. Ha a gyakorlathoz van videó, az a név alatt fut, **némítva**, így alatta szólhat a saját zenéd (ritmus, jóga stb.). A **🔇 / 🔊** gombbal kapcsolod a videó hangját. Az app hangja és sípszavai a videó fölött is szólnak. Szünetnél a videó is megáll.
6. A végén összesítő jelenik meg, és az edzés bekerül az **Előzmények** közé.
7. **Félbehagyott edzés:** ha leállítod, vagy bezárod az appot, a Tervezés oldalon megjelenik a **Folytatás innen** gomb. A megkezdett gyakorlat elejéről indul, a korábbiak elvégzettek maradnak. Az **Elvetés** gombbal eltüntetheted.

## Beállítások ⚙

- **Téma:** világos, sötét, vagy olyan, mint az eszközöd.
- **Hang edzés közben:** főkapcsoló. Kikapcsolva nincs felolvasás, metronóm, hangjelzés és sípszó. A gyakorlathoz csatolt zene és videó ettől még szól.
- **Felolvasás:** mit mondjon a hang: a gyakorlat neve (egyszer vagy minden sorozat elején), a leírás, „Pihenő” a sorozatok között, és a következő gyakorlat a pihenő hosszával. Itt állítod a hangot és a beszéd sebességét is. Mindig a kiválasztott nyelven beszél (magyarul csak magyar hanggal). Ha nincs telepítve magyar hang, az app néma marad, és megmutatja, hogyan adhatsz hozzá.
- **Metronóm:** be/ki, BPM, és hogy hányadik ütés legyen más hangú (4 = minden negyedik, 60 = 60 BPM mellett percenként egyszer, 1 = minden ütés egyforma).
- **Új gyakorlat alapbeállításai:** véletlen munkaidő és véletlen pihenő be/ki minden új gyakorlatnál.
- **Hangjelzések:** 13 hang (csengő, gong, dob, kürt, síp, bokszcsengő, berregő, triangulum, fadob …) ezekre: munka kezdete, pihenő kezdete, edzés vége. Itt állítható a hangerő, a 3-2-1 sípszó és a rezgés is.
- **Adatok:** JSON export és import (másik eszközre költözéshez), illetve minden adat törlése. Ha 30 napja nem exportáltál, az app emlékeztet rá a Tervezés oldalon.

## Telefonra telepítés (offline app)

- **iPhone:** Safari → Megosztás → **Főképernyőhöz adás**
- **Android:** Chrome menü → **Alkalmazás telepítése**

Ehhez az appnak egy **https** címen kell lennie, például GitHub Pages-en vagy Netlify-on (lásd README.md). Telepítés után internet nélkül is működik.

## Tippek

- Ha nem hallasz hangot telefonon, koppints egyszer bárhova az oldalon, és ellenőrizd a hangerőt.
- Ha nincs magyar felolvasó hang, add hozzá, majd indítsd újra a böngészőt:
  - **Windows:** Gépház → Idő és nyelv → Beszéd → Hangok hozzáadása → Magyar.
  - **Android:** Beállítások → Szövegfelolvasó (TTS) kimenet → Google beszédszolgáltatások → Hangadatok telepítése → Magyar.
  - **iPhone:** Beállítások → Kisegítő lehetőségek → Beszélt tartalom → Hangok → Magyar.
- Első telepítéskor az app a saját edzéstervedet tölti be (A nap, B nap stb.). Ha már vannak mentett adataid, azok megmaradnak.
- Az adatok csak azon az eszközön vannak, ahol létrehoztad őket. Másik eszközre exporttal vagy importtal viheted át.
