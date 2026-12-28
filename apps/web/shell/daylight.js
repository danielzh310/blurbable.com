// NOAA solar position equations, https://gml.noaa.gov/grad/solcalc/solareqns.PDF
// Use actual UTC time, independent of the demo's simulated posting clock.
/* exported isDaylight, timeZonePoint */
function isDaylight(now, [latitude, longitude]) {
  const { PI, sin, cos } = Math;
  const rad = PI / 180;
  const year = now.getUTCFullYear();
  const start = Date.UTC(year, 0, 1);
  const duration = Date.UTC(year + 1, 0, 1) - start;
  const angle = (2 * PI * (now.getTime() - start - 43200000)) / duration;
  const correction =
    229.18 *
    (0.000075 +
      0.001868 * cos(angle) -
      0.032077 * sin(angle) -
      0.014615 * cos(2 * angle) -
      0.040849 * sin(2 * angle));
  const declination =
    0.006918 -
    0.399912 * cos(angle) +
    0.070257 * sin(angle) -
    0.006758 * cos(2 * angle) +
    0.000907 * sin(2 * angle) -
    0.002697 * cos(3 * angle) +
    0.00148 * sin(3 * angle);
  const minutes =
    now.getUTCHours() * 60 + now.getUTCMinutes() + now.getUTCSeconds() / 60;
  const hourAngle = ((minutes + correction) / 4 + longitude - 180) * rad;
  // Comparing elevation also handles polar days and nights without an event time.
  const elevationSine =
    sin(latitude * rad) * sin(declination) +
    cos(latitude * rad) * cos(declination) * cos(hourAngle);
  return elevationSine >= sin(-0.833 * rad);
}

function timeZonePoint(now) {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  // Fixed-offset zones have no reference city. Approximate their solar meridian.
  return zonePoints[zone] ?? [0, -now.getTimezoneOffset() / 4];
}
