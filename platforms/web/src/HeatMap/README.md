# HeatMap

A calendar whose days are shaded by how much they hold, in five levels from the accent: who is away, how often someone trained, how many files changed.

```tsx
<HeatMap label="People away" from="2027-02-01" to="2027-03-31" values={{ "2027-02-15": 3 }}
  describe={(value) => (value === 1 ? "1 person away" : `${value} people away`)}
  selected={day} onSelect={setDay} />
<StatusLine>{details(day)}</StatusLine>
```

Without React, `@judarn/ui/calendar` gives the days, levels and names (`calendarMonths`, `calendarWeeks`, `heatLevel`, `dayName`), and `attachHeatMapKeys` gives the buttons one Tab stop and the arrow keys:

```html
<div class="jd-heat jd-heat--months" role="group" aria-label="People away">
  <table class="jd-heat__grid">
    <caption class="jd-heat__month">February 2027</caption>
    <thead><tr><th scope="col" abbr="Monday" class="jd-heat__weekday">Mon</th>…</tr></thead>
    <tbody><tr><td><button type="button" class="jd-heat__day" data-date="2027-02-15" data-level="4" aria-pressed="false" aria-label="Monday, February 15, 2027: 3 people away">
      <span class="jd-heat__number">15</span><span class="jd-heat__figure">3</span></button></td>…</tr></tbody>
  </table>
</div>
```

- `layout`: `months` (default) draws a grid per month with day numbers and figures, in cells 44px tall. At a large text size on a narrow screen it scrolls sideways. `weeks` draws one narrow column a week for a long period; it scrolls sideways, opens at the latest week and has a legend. Its days are 24px targets, so give the same days another way in, such as a list.
- Level 0 is a well. A value above 0 takes level 1 to 4 by the quarter of `max` it reaches. `max` is the highest value in the period unless you set it.
- The shades take the hue of `--accent` and set their own lightness, so `ink-100` holds 4.5:1 on every one, and 7:1 in high contrast, whatever the accent. Set `--accent` on the map to give it another color.
- `describe` says what a value means and is spoken after the date. Write 0 out too ("No one is away").
- `figure` changes the text under a day's number; return null for none. Keep it to three digits; four fit on a phone at the normal text size. In your own HTML, give a day with no figure an empty `jd-heat__figure`, so the numbers of a row stay level.
- `selected` and `onSelect` make the days buttons. The picked day has a 2px `ink-100` edge. Show its details in a `StatusLine` beside the map. Tab enters once, and the arrow keys, Home and End move between days.
- Days are ISO dates, so no time zone moves one. `weekStart` is 1 (Monday); 0 is Sunday. `lang` sets the names of days and months.
