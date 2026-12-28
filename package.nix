# SPDX-License-Identifier: AGPL-3.0-or-later
# Thistle Keep. Copyright (C) 2026 Carol and Josh (jhdrummer3).
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, gst_all_1, at-spi2-core
, gsettings-desktop-schemas, python3, espeak-ng, procps, nodejs }:

stdenv.mkDerivation {
  pname = "thistle-keep";
  version = "1.0.0";
  src = lib.cleanSource ./.;
  nativeBuildInputs = [ wrapGAppsHook3 gobject-introspection nodejs ];
  buildInputs = [ gjs gtk3 at-spi2-core gsettings-desktop-schemas gst_all_1.gstreamer gst_all_1.gst-plugins-base gst_all_1.gst-plugins-good ];
  dontBuild = true;
  doCheck = true;
  checkPhase = ''
    runHook preCheck
    node tests/test_keep.js 4
    runHook postCheck
  '';
  installPhase = ''
    runHook preInstall
    d=$out/share/thistle-keep
    mkdir -p $d/www $d/linux $out/bin
    cp www/sounds.js www/trivia.js www/world.js www/keep.js www/scene.js $d/www/
    cp linux/main.js linux/makesounds.js linux/speak_helper.py linux/app_voices.py $d/linux/
    cat > $out/bin/thistle-keep <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/thistle-keep
    install -Dm644 data/org.sona.ThistleKeep.desktop $out/share/applications/org.sona.ThistleKeep.desktop
    install -Dm644 data/org.sona.ThistleKeep.svg $out/share/icons/hicolor/scalable/apps/org.sona.ThistleKeep.svg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ python3 espeak-ng procps gjs ]})
  '';
  meta = {
    description = "Thistle Keep: a block-building castle adventure for blind and sighted players";
    license = lib.licenses.agpl3Plus;
    mainProgram = "thistle-keep";
    platforms = lib.platforms.linux;
  };
}
