/**
 * Trailers in cinema format with black bars saved inside the picture, by file
 * name: the height of one bar as a share of the picture. Measured once with
 * ffmpeg (cropdetect) on 17 December 2026. A trailer that is not listed is shown
 * as it is, so add a line here when a new one shows bars in the home banner.
 */
const BARS = {
  "BN-MOV-0001_TRL_bn.mp4": 0.04,
  "BN-MOV-0002_TRL_bn.mp4": 0.088,
  "BN-MOV-0003_TRL_bn.mp4": 0.132,
  "BN-MOV-0006_TRL_bn.mp4": 0.132,
  "BN-MOV-0007_TRL_bn.mp4": 0.123,
  "BN-MOV-0008_TRL_bn.mp4": 0.132,
  "BN-MOV-0009_TRL_bn.mp4": 0.053,
  "BN-MOV-0010_TRL_bn.mp4": 0.056,
  "BN-MOV-0011_TRL_bn.mp4": 0.103,
  "BN-MOV-0012_TRL_bn.mp4": 0.121,
  "BN-MOV-0013_TRL_bn.mp4": 0.125,
  "BN-MOV-0014_TRL_bn.mp4": 0.112,
  "BN-MOV-0016_TRL_bn.mp4": 0.132,
  "BN-MOV-0020_TRL_bn.mp4": 0.125,
  "BN-MOV-0021_TRL_bn.mp4": 0.08,
  "BN-MOV-0022_TRL_bn.mp4": 0.125,
  "BN-MOV-0025_TRL_bn.mp4": 0.123,
  "BN-MOV-0026_TRL_bn.mp4": 0.095,
  "BN-MOV-0027_TRL_bn.mp4": 0.093,
  "BN-MOV-0028_TRL_bn.mp4": 0.123,
  "BN-MOV-0029_TRL_bn.mp4": 0.103,
  "BN-MOV-0030_TRL_bn.mp4": 0.103,
  "BN-MOV-0032_TRL_bn.mp4": 0.112,
  "BN-SER-0001_TRL_bn.mp4": 0.08,
};

export const trailerBars = (url) => BARS[String(url || "").split("/").pop().split("?")[0]] ?? 0;
