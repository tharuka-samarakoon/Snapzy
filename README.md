# Snapzy
AI Powered Smart Camera

## Expo SDK 58

Open this folder in VS Code. Select Terminal > New Terminal > Command Prompt.
Use Node 22.17.0 and npm 10.9.2 or compatible versions.

    npm ci
    npm start

Use Expo Go with SDK 58 support. Connect the phone and computer to the same Wi-Fi. Scan the terminal QR code in Expo Go on Android or Camera on iPhone.
If Windows prompts about Node network access, use a trusted private network.
Stop the server with Ctrl+C.

## Phone check

1. Switch languages and enter the demo. Complete or skip the guide. Reopen the project to verify it remembers the choice.
2. Allow camera access. Try switching between both cameras.
3. Tap AI Pose. Select a reference. Tap its thumbnail to change corners or × to remove.
4. Tap the white shutter. Use Save or Share to keep a copy before retaking. The camera file is temporary. Guides stay out of the photo.

This project uses local pose cards and an on-device model. The original HTML concept remains separate. Reference images come from the original prototype's Unsplash links.

## Eagy and studio update

Run npm ci after pulling. Use npx expo start --tunnel --clear when testing via a hotspot with an Expo account.

- Tap Eagy or AI Pose. Auto pose takes one temporary photo and uses PoseNet landmarks plus simple framing and exposure rules to suggest a tip. The speaker reads guidance if your device has a voice for the selected language. Tap Eagy Check in the editor for another check.
- Hands-free samples up to six temporary photos while armed. Hold one wrist clearly above a visible shoulder for a three-second countdown. Tap Stop to cancel. Device shutter sounds may play. The model focuses on one person, may miss gestures and can trigger unintentionally. Group tips are manual. No appearance scores.
- Choose a daily card or import a photo from the gallery for the corner thumbnail. Pinterest opens a separate search. Import only images you can use. No automatic Pinterest sync.
- Portrait crops to 4:5. Tap 1×, 2× or 3×, or pinch from 1× to 6×. Digital zoom crops the center of the captured frame and reduces resolution. It does not switch lenses. The external Phone camera uses its own controls.
- Booth combines four shutter presses. Dump combines 2–9 gallery photos. Use Share to keep results. Session files are temporary. Settings contains Restart and Phone camera.
- AI and image processing run in a local WebView. No subscription billing or sign-in is active.

## Vision runtime

studio/vision.json is a JSON string containing a local browser bundle of TensorFlow.js 3.21.0, PoseNet 2.2.2 and the MobileNetV1 0.50 quant2 stride 16 model. See studio/NOTICES.txt and Apache-2.0.txt. To rebuild in a separate temporary directory, copy studio/vision.src.txt as vision.js. Install @tensorflow/tfjs@3.21.0, @tensorflow-models/posenet@2.2.2 and esbuild@0.28.2. Download model-stride16.json as net.json and group1-shard1of1.bin as net.bin from https://storage.googleapis.com/tfjs-models/savedmodel/posenet/mobilenet/quant2/050/ then run

    npx esbuild vision.js --bundle --minify --loader:.bin=binary --legal-comments=external --outfile=vision.min.js
    node -e "const fs=require('fs');fs.writeFileSync('vision.json',JSON.stringify(fs.readFileSync('vision.min.js','utf8')))"

Copy vision.json and the corresponding legal notices back into studio.

### Auto shot

Choose AI Pose and a card or import a reference. Enable the speaker for spoken tips. Tap Auto shot when everyone is ready. This switches Booth to Photo and turns off flash and timer. A small photo stays in the corner, outside the saved result. Tap the square to stop.

Eagy uses single-person PoseNet landmarks, not identity detection. Start with a clear solo portrait with eyes and shoulders visible. Pose checks use up to 20 temporary camera stills, aiming for a 45-second window. The second consecutive aligned sample with a stable nose position becomes the review photo. Mismatches reset the hold. Photos may be missed or triggered incorrectly, particularly in low light or with hidden limbs. Use Share to keep the result. Built-in targets in studio/targets.json follow the same order as the five sample photos. Run node studio/match.test.mjs to test the comparison logic.

## Camera layout

![Camera, pose coaching, Adjust, AI Auto and Crop](docs/camera.jpg)

Layout preview from a React Native Web test with sample images in place of the camera feed. Confirm on a physical device that switching Photo → Portrait → Booth keeps the preview visible, the grid lines follow the crop, and Dump opens the picker only after Choose photos. The Booth undo arrow removes the last frame from the strip.


## Photo editing

Take a photo, or use Settings → Edit a photo. Adjust exposure, contrast, saturation, warmth, shadows and vignette. Filters and repositionable crops compose with the adjustments. Hold the picture for the unedited version. Reset clears edits. Save writes a new copy to Photos. Use Share if library access is restricted. Edited exports are JPEGs up to 2560 pixels on the long side. Unedited images use the input file. Leaving the editor discards unsaved edits.

Run node studio/zoom.test.mjs to check zoom limits, pinch distance and center crop coordinates.

## Eagy and AI Auto

Open EAGY and tap Guide me & capture. Turn on the speaker first for spoken cues using the voices installed on your device. Show your eyes and shoulders. Eagy selects the closest of five solo poses from a sampled still. Tap Stop to cancel. Check front and rear cameras on your phone, including cases where no person is visible.

In Photo Shoot Studio tap AI Auto. PoseNet locates the eye region when possible. A local algorithm measures lighting, contrast and colour, using whole-image lighting when the eyes are unclear. Auto replaces the tone settings. Undo restores the previous edit. Drag a cropped picture to reframe it. Run node studio/analysis.test.mjs for reference selection and lighting checks.

## Free crop and pose imports

Choose Crop → Free. Drag a gold corner to resize or drag inside to move the frame. Tap Free again to restore full bounds. Adjust shows the cropped composition. Use Undo or Redo to revisit a change. Scroll the adjustment row to reach Brilliance, Brightness, Black Point, Vibrance, Tint, Sharpness and Grain.

In EAGY choose Gallery poses to select up to six saved solo images. A successful selection replaces the current session’s imports. The Pinterest shortcut opens external search. Save permitted images to your device first. Snapzy does not read your browsing activity. For a particular reference, tap its thumbnail and Auto shot. For recommendations tap Suggest, then reopen EAGY to browse the ranked list. Ranking uses visible joints and framing from the last sample. Left and right cues refer to the image frame.

The Eagy icon is a vector redraw. Expo Go uses its own launcher icon. An installed standalone build uses eagy.png.
