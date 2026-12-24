// The heart of Vida (its src/formas/vida.ts), copied: edit it there and copy again.
export const HEART_SDF = /* glsl */ `
  // A real heart's plan, simplified and seen from the front: two ventricles wound round each other
  // down to one tip (to your right, as it is in someone facing you), two atria on top, the aorta's
  // arch, the pulmonary trunk and the great veins. The vessels have no ends: they thin out.
  float vasos(vec3 p) {
    float ao = cap(p, vec3(0.04, 0.30, 0.0), vec3(0.12, 0.92, 0.02), 0.150, 0.135);
    vec3 q = p - vec3(-0.13, 0.92, -0.05); q.xz *= rot(0.35);
    float arco = max(length(vec2(length(q.xy) - 0.25, q.z)) - 0.128, -q.y);
    ao = smin(ao, arco, 0.05);
    ao = smin(ao, cap(p, vec3(-0.37, 0.93, -0.14), vec3(-0.36, 0.20, -0.42), 0.12, 0.10), 0.06);
    ao = smin(ao, cap(p, vec3(-0.02, 1.13, -0.02), vec3(0.08, 1.75, 0.02), 0.062, 0.045), 0.07);
    ao = smin(ao, cap(p, vec3(-0.14, 1.16, -0.05), vec3(-0.15, 1.78, -0.05), 0.050, 0.038), 0.06);
    ao = smin(ao, cap(p, vec3(-0.26, 1.12, -0.08), vec3(-0.40, 1.70, -0.10), 0.052, 0.040), 0.06);
    float pu = cap(p, vec3(0.10, 0.22, 0.30), vec3(-0.13, 0.74, 0.17), 0.170, 0.135);
    pu = smin(pu, cap(p, vec3(-0.13, 0.74, 0.14), vec3(-0.92, 0.92, -0.20), 0.115, 0.06), 0.09);
    pu = smin(pu, cap(p, vec3(-0.08, 0.74, 0.06), vec3(0.86, 0.80, -0.30), 0.10, 0.06), 0.09);
    float ve = cap(p, vec3(0.40, 0.30, -0.10), vec3(0.34, 1.60, -0.10), 0.118, 0.095);
    return min(min(ao, pu), ve);
  }
  /** How far a place is from the groove between the ventricles, where the great artery runs. */
  float surco(vec3 p) {
    vec3 g = vec3(p.x, p.y, p.z * 1.08);
    return cap(g, vec3(-0.12, 0.08, -0.08), vec3(-0.44, -0.74, 0.10), 0.45, 0.185) - cap(g, vec3(0.24, 0.06, 0.16), vec3(-0.30, -0.64, 0.20), 0.36, 0.150);
  }
  float cuerpo(vec3 p) {
    // The left ventricle makes the tip; the right one lies across it in front, with a groove between.
    vec3 g = vec3(p.x, p.y, p.z * 1.08);
    float iz = smin(cap(g, vec3(-0.12, 0.08, -0.08), vec3(-0.44, -0.74, 0.10), 0.45, 0.185), elip(g - vec3(-0.25, -0.26, -0.02), vec3(0.45, 0.56, 0.44)), 0.20);
    float de = smin(cap(g, vec3(0.24, 0.06, 0.16), vec3(-0.30, -0.64, 0.20), 0.36, 0.150), elip(g - vec3(0.13, -0.17, 0.18), vec3(0.42, 0.43, 0.34)), 0.18);
    float v = smin(iz, de, 0.075);
    float ai = elip(p - vec3(-0.36, 0.38, -0.20), vec3(0.27, 0.19, 0.27));
    float ad = elip(p - vec3(0.42, 0.28, 0.02), vec3(0.25, 0.32, 0.29));
    // (An atrium's skin is not smooth: soft folds, like a leaf's edge.)
    float pl = 0.018 * sin(p.y * 24.0 + p.x * 9.0);
    return smin(v, min(ai, ad) + pl, 0.05);
  }
  vec3 frente(vec3 p) { return vec3(-p.x, p.yz); }
  float sdf(vec3 p) { p = frente(p); return smin(cuerpo(p), vasos(p), 0.05); }
  /** 0 … 0.45 the muscle, and how much of an artery runs there; 1 … 2 a vessel, and how near it is to where it thins out. */
  float region(vec3 p) {
    p = frente(p);
    float w;
    if (cuerpo(p) < vasos(p)) {
      // The arteries that feed it: one down the groove, and branches that leave it and fork.
      float s = surco(p) + 0.030 * sin(p.y * 13.0) + 0.05 * (n3(p * 5.0) - 0.5);
      float t = p.y * 0.86 - abs(s) * 0.75 + 0.10 * (n3(p * 4.0 + 9.0) - 0.5);
      float rama = abs(fract(t * 4.3) - 0.5) / 4.3, fina = abs(fract(t * 13.0 + 0.8 * n3(p * 7.0)) - 0.5) / 13.0;
      float k = 1.0 - ss(0.005, 0.024, abs(s));
      k = max(k, 0.8 * (1.0 - ss(0.003, 0.013, rama)) * (1.0 - ss(0.35, 0.75, abs(s))));
      k = max(k, 0.4 * (1.0 - ss(0.002, 0.007, fina)) * ss(0.05, 0.2, abs(s)) * (1.0 - ss(0.3, 0.6, abs(s))));
      w = 0.45 * k * (1.0 - ss(0.10, 0.28, p.y));
    } else w = 1.0 + min(max(ss(1.12, 1.62, p.y), ss(0.40, 0.84, abs(p.x)) * ss(0.55, 0.65, p.y)), 0.999);
    return w;
  }`;
