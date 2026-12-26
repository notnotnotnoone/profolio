#version 300 es
// The flexrouter picture: a grid of digit cells that forms strands, a river, "429" and "$0".
precision highp float;
precision highp sampler2D;

in vec2 uv;
out vec4 o;

uniform vec2 u_size;      // canvas, css px
uniform vec2 u_cell;      // one digit cell, css px
uniform float u_dpr;
uniform float u_time;
uniform float u_stageX;   // where the stage starts, css px; 0 when stacked (no strands)
uniform float u_bendFrom; // strands run level until here
uniform float u_textRight;// right edge of the text the strands pass: they stay steady until there
uniform float u_wipe;     // the front, in stage widths
uniform float u_wipeDir;
uniform float u_kick;     // the jolt when the cut-off lands
uniform int u_state;      // beat ahead of the front
uniform int u_prevState;  // beat behind it
uniform vec4 u_weight;    // each provider's share of the river
uniform vec4 u_red;       // how failed each provider is
uniform vec4 u_nameX;     // right edge of each name, css px
uniform vec4 u_nameY;     // middle of each name, fraction of the height
uniform vec3 u_palette[4];
uniform sampler2D u_glyphs;
uniform sampler2D u_digits;
uniform sampler2D u_words; // r: "429", g: "$0"

const vec3 RED = vec3(1.0, 0.24, 0.17);

float hash(vec2 p) {
  uvec2 q = uvec2(ivec2(p) + 32768);
  uint n = (q.x * 1597334677u) ^ (q.y * 3812015801u);
  n *= 1597334677u;
  n ^= n >> 16;
  n *= 2246822519u;
  n ^= n >> 13;
  return float(n) / 4294967295.0;
}

float glyph(float digit, vec2 inCell) {
  if (digit > 9.5) return 0.0;
  vec2 at = vec2((digit + clamp(inCell.x, 0.02, 0.98)) / 10.0, inCell.y);
  float lod = max(0.0, log2(48.0 / (u_cell.x * u_dpr)));
  return textureLod(u_glyphs, at, lod).r;
}

float recordedDigit(float column, float row) {
  return floor(texelFetch(u_digits, ivec2(int(mod(column, 240.0)), int(row)), 0).r * 255.0 / 20.0 + 0.5);
}

// The digits of "429 429 429 ...", sheared so the words stack diagonally.
float refusedDigit(vec2 cell) {
  float k = mod(cell.x + cell.y * 2.0, 4.0);
  return k < 0.5 ? 4.0 : k < 1.5 ? 2.0 : k < 2.5 ? 9.0 : 10.0;
}

float warpAt(float x, float y) {
  return 0.055 * sin(x * 6.2 - u_time * 0.40) + 0.035 * sin(x * 12.5 + u_time * 0.27 + y * 4.0) + 0.03 * sin(x * 3.1 + u_time * 0.18);
}

// Column of this cell's digit in its provider's row: the row flows to the right.
float flowing(vec2 cell, float provider) {
  float speed = 8.0 + 6.0 * hash(vec2(cell.y, provider + 3.0));
  return cell.x - floor(u_time * speed + hash(vec2(cell.y, provider)) * 90.0);
}

float totalWeight() {
  return u_weight.x + u_weight.y + u_weight.z + u_weight.w;
}

// The stage, at q = (stage widths, canvas heights), for one beat.
vec3 look(int state, vec2 cell, vec2 inCell, vec2 q) {
  float x = q.x, y = q.y;
  vec2 words = texture(u_words, q).rg;

  if (state == 1) {
    float wordColumn = floor((cell.x + cell.y * 2.0) / 4.0);
    float seed = hash(vec2(wordColumn, cell.y));
    float flicker = hash(vec2(wordColumn + floor(u_time * 2.0 + seed * 7.0) * 5.0, cell.y));
    float g = glyph(refusedDigit(cell), inCell);
    float inWord = words.r;
    float fade = u_stageX < 1.0 ? 1.0 : smoothstep(0.02, 0.18, x);
    float haze = 0.10 + 0.10 * pow(0.5 + 0.5 * sin(x * 5.0 + y * 7.0), 2.0);
    float light = mix(fade * haze * (0.5 + seed), (0.75 + 0.55 * seed) * (flicker > 0.93 ? 0.25 : 1.0) * (1.0 + u_kick * 1.6), inWord);
    vec3 color = mix(RED, vec3(1.0, 0.80, 0.70), inWord * (smoothstep(0.72, 1.0, seed) * 0.75 + u_kick * 0.4));
    return color * light * g * 1.9 + RED * inWord * (0.085 + u_kick * 0.12);
  }

  // Which provider's band this height falls in, and where across it (-1..1).
  float warp = warpAt(x, y);
  float river = (y + warp * 0.8 - 0.19) / 0.61;
  float band = 0.0, v = 2.0, above = 0.0;
  for (int i = 0; i < 4; i++) {
    float w = u_weight[i] / totalWeight();
    if (river >= above && river < above + w && w > 0.002) { band = float(i); v = (river - above) / w * 2.0 - 1.0; }
    if (river >= 1.0 && w > 0.002) band = float(i);
    if (river < 0.0 && w > 0.002 && v > 1.5) { band = float(i); v = 1.4; }
    above += w;
  }
  if (state == 0) { band = 1.0; v = (y + warp - 0.5) / 0.17; }

  float fade = u_stageX < 1.0 ? 1.0 : smoothstep(0.02, 0.18, x);
  float inBand = (1.0 - smoothstep(0.80, 1.02, abs(v))) * fade;
  int b = int(band);
  vec3 bandColor = u_palette[b];
  float column = flowing(cell, band);
  float word = hash(vec2(floor(column / 5.0), cell.y + band * 71.0));
  float digit = recordedDigit(column + cell.y * 35.0, band);
  float phase = x * 7.0 - u_time * 0.36 + band * 1.9;
  float fold = pow(0.5 + 0.5 * sin(v * 2.1 + phase), 1.6);
  float inZero = state == 2 ? words.g : 0.0;
  float failed = state == 2 ? u_red[b] * max(inBand, inZero) : 0.0;

  float light = inBand * (state == 0 ? 0.35 + 0.9 * fold : 0.025 + 0.10 * fold) * (0.45 + 0.75 * word);
  light = mix(light, (0.85 + 0.4 * fold) * (0.8 + 0.45 * word), inZero);
  vec3 color = mix(bandColor, vec3(1.0), smoothstep(0.78, 1.0, word) * (inZero * 0.55 + 0.2));
  if (failed > 0.01) {
    digit = failed > 0.5 ? refusedDigit(cell) : digit;
    color = mix(color, RED * 1.25, failed);
    bandColor = mix(bandColor, RED, failed);
    light = mix(light, max(light, mix(0.24, 0.8, inZero)), failed);
  }
  return color * light * glyph(digit, inCell) * 1.95 + bandColor * light * mix(0.05, 0.15, inZero);
}

// The strands from the four names into the stage. `front` lights them as the front passes.
vec3 strands(int state, vec2 cell, vec2 inCell, vec2 q, float front) {
  if (u_stageX < 1.0 || q.x > 0.19) return vec3(0.0);
  float x = q.x, y = q.y;
  float stageWidth = u_size.x - u_stageX;
  float px = x * stageWidth + u_stageX;
  float warp = warpAt(x, y);
  float fade = smoothstep(0.02, 0.18, x);
  float above = 0.0;
  vec3 color = vec3(0.0);

  for (int i = 0; i < 4; i++) {
    float w = u_weight[i] / totalWeight();
    float provider = float(i);
    float endY = 0.19 + 0.61 * (above + w * 0.5) - warp * 0.8;
    float endHalf = max(0.61 * w * 0.5, 0.004);
    above += w;
    if (state != 2) {
      if (i != 1) continue;
      endY = state == 0 ? 0.5 - warp : 0.5;
      endHalf = state == 0 ? 0.17 : 0.12;
    }
    float t = smoothstep(u_bendFrom, u_stageX + 0.17 * stageWidth, px);
    float wobble = 0.010 * sin(px * 0.035 - u_time * 1.1 + provider * 2.0) * (1.0 - t) * smoothstep(0.0, 60.0, px - max(u_nameX[i], u_textRight));
    float centre = mix(u_nameY[i], endY, t) + wobble;
    float half_ = mix(0.0165, endHalf, t * t);
    float v = (y - centre) / half_;
    float inStrand = (1.0 - smoothstep(0.80, 1.04, abs(v))) * smoothstep(u_nameX[i] + 8.0, u_nameX[i] + 30.0, px) * (1.0 - fade);
    if (inStrand < 0.002) continue;

    float failed = state == 1 ? 1.0 : u_red[i];
    float column = flowing(cell, provider);
    float word = hash(vec2(floor(column / 5.0), cell.y + provider * 71.0));
    float digit = failed > 0.5 ? refusedDigit(cell) : recordedDigit(column + cell.y * 35.0, provider);
    float fold = pow(0.5 + 0.5 * sin(v * 2.1 + x * 7.0 - u_time * 0.36 + provider * 1.9), 1.6);
    float farLight = state == 0 ? 0.35 + 0.9 * fold : state == 1 ? 0.12 : 0.06 + 0.12 * fold;
    float light = inStrand * mix(1.15, farLight, smoothstep(0.0, 1.0, t)) * (0.5 + 0.7 * word) * mix(1.0, 0.55, failed);
    vec3 tint = mix(mix(u_palette[i], vec3(1.0), smoothstep(0.78, 1.0, word) * 0.5), RED, failed);
    color += tint * light * (1.0 + front * 2.2) * (glyph(digit, inCell) * 1.95 + 0.11);
  }
  return color;
}

void main() {
  vec2 px = vec2(uv.x, 1.0 - uv.y) * u_size;
  vec2 cell = floor(px / u_cell);
  vec2 inCell = fract(px / u_cell);
  vec2 q = (cell + 0.5) * u_cell;
  q = vec2((q.x - u_stageX) / (u_size.x - u_stageX), q.y / u_size.y);

  float edge = u_wipe + 0.035 * sin(q.y * 9.0 + u_time) + 0.05 * (hash(vec2(cell.y, floor(u_time * 3.0))) - 0.5);
  float ahead = (q.x - edge) * u_wipeDir;
  int state = ahead < 0.0 ? u_state : u_prevState;
  vec3 color = q.x < 0.0 ? vec3(0.0) : look(state, cell, inCell, q);

  float glowing = exp(-pow(ahead / 0.05, 2.0)) * step(u_wipe, 1.12);
  color += strands(state, cell, inCell, q, glowing);
  float front = glowing * step(-0.12, u_wipe) * (u_stageX < 1.0 ? 1.0 : smoothstep(-0.01, 0.06, q.x));
  int band = int(clamp(floor((q.y - 0.19) / 0.61 * 4.0), 0.0, 3.0));
  vec3 frontColor = u_state == 1 ? RED : mix(u_palette[band], vec3(1.0), 0.35);
  color += frontColor * front * (glyph(floor(hash(cell + floor(u_time * 18.0)) * 10.0), inCell) * 1.7 + 0.16);

  // Faint background digits, slowly changing.
  float noise = hash(cell + floor(u_time * 0.6 + hash(cell) * 9.0) * vec2(13.0, 7.0));
  color += vec3(0.36, 0.47, 0.58) * mix(0.018, 0.045, smoothstep(-0.1, 0.1, q.x)) * glyph(floor(noise * 10.0), inCell);

  // Keep the headline and the button on quiet ground.
  float inStage = u_stageX < 1.0 ? 1.0 : smoothstep(-0.04, 0.06, q.x);
  color *= 1.0 - 0.88 * inStage * (1.0 - smoothstep(0.15, 0.215, q.y));
  color *= 1.0 - 0.9 * inStage * smoothstep(0.84, 0.90, q.y);
  o = vec4(color * 0.5, 1.0);
}
