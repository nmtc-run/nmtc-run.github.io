{% assign springFall = page.season | capitalize %}
{% assign potluck = '' %}
{% if series.potluck %}
  {% assign potluck = series.potluck | prepend: ' at ' %}
{% endif %}

# Everyone is welcome {#fun-events-and-competitive-racing}

All ages and experience levels are well represented. The vibe is a lot like a neighborhood barbecue: a community gathering to meet old friends and make new ones. Test yourself against many of the area's fastest trail runners, enjoy a fun run with friends, or both. It's entirely up to you.

# Race results and series standings {#overall-standings}

We post results and update the standings after each race, often the same day, and let runners know on the [NMTC Facebook page](https://www.facebook.com/295987053807192){:target="_blank"}.

**Scoring:** At each race, the first man, woman, and nonbinary runner each earn 150 points, second place earns 149, and so on. Volunteers earn points, too. We drop everyone's lowest score. Run or volunteer at every race to earn 25 bonus points.

<div class="buttons"><a class="button" href="/results{{ page.url }}?gender=All">Results</a> <a class="button" href="/standings{{ page.url }}?gender=All">Standings</a></div>

# Registration

**Series races are free.** Free! For those who you wish to make a financial contribution to support our grassroots org, look for the donation jar at the check-in table or [make a donation today](/donate).  Every dollar supports the continued viability of the Spring and Fall Series, the Eugene Curnow Trail Marathon, and the Minnesota Voyageur Trail Ultramarathon.

**Check in at the starting line of each race.** If you arrive about an hour before the race start, look for the person sitting at a folding table with a laptop. And if you arrive a little closer to race time, look for the line of people near the folding table and laptop!  

**Required: submit a waiver once per year.** Waiver forms are provided at the check-in table at all races—or you can download, print, and sign the waiver in advance:

<div class="buttons"><a class="button" href="https://drive.google.com/file/d/1Oi7ZZGoC_LKUgtKJ8Bj_u7ClPld5iRRD/view" target="_blank" rel="noopener">Download waiver</a></div>

# Details

**Trail markings:** Follow the hot orange pin flags with “NMTC” on them. If you don’t see one after 0.1 miles or so, you are off course! Turns are marked with a series of pin flags a few feet apart on the side to which you’ll be turning—for example, a right-hand turn marked with three pin flags on the runner's right hand side. For more, see [course marking](/course-marking).

**Runner safety:** Series races are designed to avoid road crossings (one counterexample: runners share driving lanes with neighborhood auto traffic during a brief portion of Spirit Mountain, our Spring road race). As always, many of our race courses feature rugged woodland singletrack with roots, rocks, and other potential hazards. Watch footing on the bridges; they can be slippery, especially when wet, and some may have boards missing. 

**Rainout/cancellation policy:** Check the [NMTC Facebook page](https://www.facebook.com/runnmtc/){:target="_blank"} for the latest information. If we cancel a race, we announce the cancellation on Facebook by noon on race day. 

**Cupless:** NMTC races are cup-free races. We supply water at the start/finish line of every race, but you must bring your own cup.

**Photos:** Photos are often uploaded to the [NMTC Facebook page](https://www.facebook.com/runnmtc).

# Volunteer opportunities

Not running? Volunteer instead! You'll earn points toward the {{ springFall }} Series overall standings and stay eligible for the [Ella Fennessey Award](/fennessey-award).

If you're interested in volunteering, [contact us](/contact) in advance or show up between 5:30 and 6:00 pm on race day. We'll find a job for everyone!

# Potluck & prizes

Join us after the final race for awards and a potluck{{ potluck }}. Bring a dish to share! Everyone who runs or volunteers in support of at least one {{ springFall }} Series race earns a prize. Prizes are generously donated by individuals and local businesses, including:

{% assign labels = '' %}
{% for donor in site.data.donors %}
  {% assign label = donor.person | default: donor.places[0].name %}
  {% assign labels = labels | append: label | append: '¦' | append: forloop.index0 | append: '¬' %}
{% endfor %}
{% assign labels = labels | split: '¬' | sort_natural %}
{% for label in labels %}
{%- assign index = label | split: '¦' | last | plus: 0 -%}
{%- assign donor = site.data.donors[index] -%}
* {{ donor.person }}{% if donor.person and donor.places %} of {% endif %}
{%- for place in donor.places -%}
  {%- if forloop.last and forloop.length > 1 -%}{% if forloop.length > 2 %},{% endif %} and {% elsif forloop.first == false %}, {% endif -%}
  {%- if place.url -%}[{{ place.name }}]({{ place.url }}){:target="_blank"}{%- else -%}{{ place.name }}{%- endif -%}
{%- endfor %}
{% endfor %}
