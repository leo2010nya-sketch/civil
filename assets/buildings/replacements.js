// User-provided replacement art, cropped from the two buildings in the reference image.
const replacementScript = document.currentScript;
CivilBuildingAtlas.registerReplacement(
  'temple',
  new URL('replacements/temple.png?v=1', replacementScript.src).href,
  [-45, -52, 90, 104]
);
CivilBuildingAtlas.registerReplacement(
  'harbor',
  new URL('replacements/harbor.png?v=1', replacementScript.src).href,
  [-48, -50, 96, 98]
);
