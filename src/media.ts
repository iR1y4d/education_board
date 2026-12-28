/**
 * ALL IMAGES AND VIDEOS LIVE HERE.
 * Swap any link for your own (a full URL, or a file placed in /public).
 * Sections 2 and 3 read pixels, so external hosts must allow CORS.
 */
const CDN = "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P";
const proxy = (file: string, w: number) =>
  `https://images.higgs.ai/?default=1&output=webp&url=${encodeURIComponent(`${CDN}/${file}`)}&w=${w}&q=85`;
const pexels = (id: number, w = 800, h = 1200) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&fit=crop&h=${h}&w=${w}`;

/* Section 1: hero background video */
export const HERO_VIDEO = `${CDN}/hf_20260314_131748_f2ca2a28-fed7-44c8-b9a9-bd9acdd5ec31.mp4`;

/* Section 2: scroll-driven video + the still shown while it loads */
// Old scroll video (to revert, uncomment the line below and comment/remove the test line):
// export const SCROLL_VIDEO = `${CDN}/hf_20261216_075950_92b83b6a-b2f5-4cc9-8670-b633e9ff612d.mp4`;
export const SCROLL_VIDEO = "https://raw.githubusercontent.com/iR1y4d/education_board/refs/heads/main/20261228_013125_UTC_0.mp4";
export const SCROLL_POSTER = proxy("hf_20261216_073007_fd088ed5-20f7-442a-bb2f-c7918a9896ce.png", 1920);
export const PLAN_IMAGES = [pexels(8199556, 500, 400), pexels(6256067, 500, 400), pexels(35531445, 500, 400)];

/* Section 3: the three liquid-blur images (portrait, about 3:4) */
export const LIQUID_IMAGES = [
  proxy("hf_20261221_074548_50dfb81b-caf3-4f79-824c-cf516f42071f.png", 1050),
  proxy("hf_20261221_074547_eeab1fd2-eaf5-4a92-ae5f-03829f1a32b6.png", 1050),
  proxy("hf_20261221_074546_75f93862-a7f3-41e4-9c46-5a70ae0194f9.png", 1050),
];
/* true = black and white, false = full colour */
export const LIQUID_GREYSCALE = true;

/* Section 4: one cover image per course, in shelf order */
export const COURSE_IMAGES = [
  6256253, 29081720, 6549588, 7013909, 8199560, 2714073,
  33967480, 6550126, 8471860, 6281046, 37358615, 20746516,
].map((id) => pexels(id));
