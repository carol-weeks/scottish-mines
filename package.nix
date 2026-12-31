# SPDX-License-Identifier: AGPL-3.0-or-later
# Scottish Mines. Copyright (C) 2026 Carol and Josh (jhdrummer3).
{ lib, stdenv, gjs, gtk3, gobject-introspection, wrapGAppsHook3, gst_all_1, at-spi2-core
, gsettings-desktop-schemas, python3, espeak-ng, procps, nodejs, fetchurl, piper-tts }:

# Piper voices that run on this computer (rhasspy/piper-voices): Alba (CC BY 4.0) and
# Northern English Male (CC BY-SA 4.0). See VOICES.md.
let
  voices = "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB";
  narrator = fetchurl { url = "${voices}/alba/medium/en_GB-alba-medium.onnx"; hash = "sha256-H52oCbbaHvQZC7XdbM5PSvgDJ0U56c+eBpMIUVC6w9c="; };
  narratorConfig = fetchurl { url = "${voices}/alba/medium/en_GB-alba-medium.onnx.json"; hash = "sha256-7UsfAVqKrl6ybUve7XtxLGYPVpig3ZVKpt+ci+YLkAs="; };
  man = fetchurl { url = "${voices}/northern_english_male/medium/en_GB-northern_english_male-medium.onnx"; hash = "sha256-QRmdVXdsFCwVHgGM93vqgMpfAbe4NPgc14HfW3Ub8vs="; };
  manConfig = fetchurl { url = "${voices}/northern_english_male/medium/en_GB-northern_english_male-medium.onnx.json"; hash = "sha256-AVnUgWCSOOR+MRFEltAEuG17SdH5WoGt+25f91jZkBM="; };
in stdenv.mkDerivation {
  pname = "scottish-mines";
  version = "1.2.0";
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
    d=$out/share/scottish-mines
    mkdir -p $d/www $d/linux $d/voices $out/bin $out/libexec
    cp www/sounds.js www/voice.js www/trivia.js www/world.js www/keep.js www/scene.js $d/www/
    cp linux/main.js linux/makesounds.js linux/voice_helper.py $d/linux/
    cp LICENSE VOICES.md $d/
    cat > $out/bin/scottish-mines <<SH
    #!${stdenv.shell}
    exec ${gjs}/bin/gjs $d/linux/main.js "\$@"
    SH
    chmod +x $out/bin/scottish-mines
    install -Dm644 data/org.sona.ScottishMines.desktop $out/share/applications/org.sona.ScottishMines.desktop
    install -Dm644 data/org.sona.ScottishMines.svg $out/share/icons/hicolor/scalable/apps/org.sona.ScottishMines.svg
    # The voice helper runs with Piper's own Python and libraries
    # (the first three lines of Piper's program set them up).
    v=$out/libexec/scottish-mines-voices
    head -n 3 ${piper-tts}/bin/.piper-wrapped > $v
    grep -q site.addsitedir $v || { echo "Piper's program changed: update package.nix"; exit 1; }
    cat linux/voice_helper.py >> $v
    chmod +x $v
    ln -s ${narrator} $d/voices/narrator.onnx; ln -s ${narratorConfig} $d/voices/narrator.onnx.json
    ln -s ${man} $d/voices/man.onnx; ln -s ${manConfig} $d/voices/man.onnx.json
    printf 'helper=%s\nnarrator=%s\nman=%s\n' $v $d/voices/narrator.onnx $d/voices/man.onnx > $d/linux/natural_voices.cfg
    runHook postInstall
  '';
  preFixup = ''
    gappsWrapperArgs+=(--prefix PATH : ${lib.makeBinPath [ python3 espeak-ng procps gjs ]})
  '';
  # Every voice really speaks.
  doInstallCheck = true;
  installCheckPhase = ''
    $out/libexec/scottish-mines-voices --check $out/share/scottish-mines/voices/narrator.onnx $out/share/scottish-mines/voices/man.onnx
  '';
  meta = {
    description = "Scottish Mines: a block-building castle adventure for blind and sighted players";
    license = lib.licenses.agpl3Plus;
    mainProgram = "scottish-mines";
    platforms = lib.platforms.linux;
  };
}
