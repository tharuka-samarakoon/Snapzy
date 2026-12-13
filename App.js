import { autoTone, rankPoses } from "./studio/analysis";
import Editor from "./studio/Editor";
import { clampZoom, centeredCrop, span } from "./studio/zoom";
import { evaluateHold, usable } from "./studio/match";
import targets from "./studio/targets.json";
import Engine from "./studio/Engine";
import { coach } from "./studio/coach";
import { File } from "expo-file-system";
import * as Speech from "expo-speech";
import Ionicons from "@expo/vector-icons/Ionicons";
import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Animated,
  Easing,
  Text,
  Pressable,
  Image,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Alert,
  Linking,
  StatusBar,
  BackHandler,
  Platform,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";

import store from "@react-native-async-storage/async-storage";
import { AppState } from "react-native";
import * as Picker from "expo-image-picker";
import { manipulateAsync, SaveFormat } from "expo-image-manipulator";
// Normalized PoseNet joints shared by the illustration and the matcher.
function stance(elbows, hands, feet) {
  return [
    [0.5, 0.145],
    [0.526, 0.13],
    [0.474, 0.13],
    null,
    null,
    [0.619, 0.245],
    [0.381, 0.245],
    ...elbows,
    ...hands,
    [0.57, 0.51],
    [0.43, 0.51],
    [0.57, 0.7],
    [0.43, 0.7],
    ...feet,
  ].map((p) => (p ? [...p, 1] : [0, 0, 0]));
}
const wide = [
    [0.68, 0.91],
    [0.32, 0.91],
  ],
  relaxed = [
    [0.61, 0.91],
    [0.39, 0.91],
  ];
const sketches = [
  [
    stance(
      [
        [0.75, 0.36],
        [0.25, 0.36],
      ],
      [
        [0.59, 0.46],
        [0.41, 0.46],
      ],
      wide,
    ),
    "Stand wide, hands on hips",
    "පාද ඈත් කරලා අත් දෙක ඉණට තියාගන්න",
  ],
  [
    stance(
      [
        [0.76, 0.2],
        [0.35, 0.39],
      ],
      [
        [0.61, 0.1],
        [0.34, 0.54],
      ],
      relaxed,
    ),
    "Bring one hand to your hair",
    "එක අතක් හිස ළඟට ගන්න",
  ],
  [
    stance(
      [
        [0.72, 0.145],
        [0.28, 0.145],
      ],
      [
        [0.84, 0.035],
        [0.16, 0.035],
      ],
      wide,
    ),
    "Reach up in a V",
    "අත් දෙක ඉහළට දිග හැරලා V හැඩයට තියාගන්න",
  ],
  [
    stance(
      [
        [0.65, 0.38],
        [0.35, 0.38],
      ],
      [
        [0.65, 0.54],
        [0.35, 0.54],
      ],
      [
        [0.45, 0.91],
        [0.55, 0.91],
      ],
    ),
    "Cross your ankles, relax your arms",
    "වළලුකර හරස් කරලා අත් දෙක පහළට දාන්න",
  ],
];
function Figure({ points, w, h }) {
  const links = [
    [5, 6],
    [5, 7],
    [7, 9],
    [6, 8],
    [8, 10],
    [5, 11],
    [6, 12],
    [11, 12],
    [11, 13],
    [12, 14],
    [13, 15],
    [14, 16],
  ];
  const weight = w * 0.055;
  return (
    <View
      accessible
      accessibilityLabel="Pose illustration"
      style={{
        width: w,
        height: h,
        backgroundColor: "#162438",
        borderRadius: w * 0.12,
        overflow: "hidden",
      }}
    >
      {links.map(([i, j]) => {
        const [x, y] = points[i],
          [u, v] = points[j],
          dx = (u - x) * w,
          dy = (v - y) * h,
          len = Math.hypot(dx, dy);
        return (
          <View
            key={i + "-" + j}
            style={{
              position: "absolute",
              width: len + weight,
              height: weight,
              left: ((x + u) * w) / 2 - (len + weight) / 2,
              top: ((y + v) * h) / 2 - weight / 2,
              borderRadius: weight,
              backgroundColor: [7, 8, 9, 10, 15, 16].includes(j)
                ? gold
                : "#dceafa",
              transform: [{ rotate: Math.atan2(dy, dx) + "rad" }],
            }}
          />
        );
      })}
      <View
        style={{
          position: "absolute",
          width: w * 0.19,
          height: w * 0.19,
          left: w * 0.405,
          top: h * 0.135 - w * 0.095,
          borderRadius: w,
          backgroundColor: "#dceafa",
        }}
      />
    </View>
  );
}
const samples = [
  [
    require("./photo-1524504388940-b1c1722653e1.jpg"),
    "Look over your shoulder",
    "උරහිසට ඉහළින් බලන්න",
  ],
  [
    require("./photo-1515886657613-9f3515b0c78f.jpg"),
    "Shift your weight to one foot",
    "එක කකුලකට බර දෙන්න",
  ],
  [
    require("./photo-1529626455594-4ff0802cfb7e.jpg"),
    "Turn towards the light",
    "එළිය දිහාට හැරෙන්න",
  ],
  [
    require("./photo-1534528741775-53994a69daeb.jpg"),
    "Look into the lens",
    "කැමරාව දිහා බලන්න",
  ],
  [
    require("./photo-1507003211169-0a1dd7228f2d.jpg"),
    "Relax your shoulders",
    "උරහිස් ලිහිල් කරන්න",
  ],
  ...sketches.map(([, en, si]) => [null, en, si]),
];
const modes = ["Portrait", "Photo", "Booth"];
function swipeMode(mode, dx, dy) {
  const index = modes.indexOf(mode);
  if (index < 0 || Math.abs(dx) < 48 || Math.abs(dx) < 1.6 * Math.abs(dy))
    return;
  return modes[index + (dx < 0 ? 1 : -1)];
}
function ZoomBar({ scale, onSelect }) {
  const [zoom, setZoom] = useState(1);
  useEffect(() => {
    // Synchronize after returning from review or pose coaching.
    scale.stopAnimation((value) => setZoom(Number(value.toFixed(1))));
    const id = scale.addListener(({ value }) =>
      setZoom(Number(value.toFixed(1))),
    );
    return () => scale.removeListener(id);
  }, [scale]);
  return (
    <View
      style={{
        ...row,
        paddingVertical: 0,
        gap: 0,
        borderRadius: 28,
        paddingHorizontal: 4,
        backgroundColor: "#101012aa",
      }}
    >
      {[1, 2, 3].map((n) => {
        const selected =
          n === 1
            ? zoom < 1.5
            : n === 2
              ? zoom >= 1.5 && zoom < 2.5
              : zoom >= 2.5;
        return (
          <Pressable
            key={n}
            accessibilityLabel={"Zoom " + n + "x"}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onSelect(n)}
            style={{
              width: 48,
              height: 48,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <View
              style={{
                borderRadius: 23,
                backgroundColor: selected ? "#49494ce6" : "#11111388",
                width: selected ? 40 : 32,
                height: selected ? 40 : 32,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                maxFontSizeMultiplier={1.1}
                style={{
                  ...label,
                  fontSize: selected ? 15 : 13,
                  color: selected ? gold : "white",
                }}
              >
                {selected ? Number(zoom.toFixed(1)) + "×" : n}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}
const gold = "#ffd60a",
  fill = StyleSheet.absoluteFill;
const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-evenly",
  paddingVertical: 9,
};
const label = { color: "white", fontWeight: "600", textAlign: "center" };
const glassButton = {
  height: 46,
  width: 46,
  borderRadius: 23,
  alignItems: "center",
  justifyContent: "center",
  backgroundColor: "#101012ab",
  borderColor: "#ffffff30",
  borderWidth: 1,
};
function ModeRail({ mode, onSelect }) {
  const [width, measure] = useState(0);
  const [position] = useState(() => new Animated.Value(modes.indexOf(mode)));
  useEffect(() => {
    const motion = Animated.spring(position, {
      toValue: modes.indexOf(mode),
      speed: 24,
      bounciness: 2,
      useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [mode, position]);
  const slot = width / 4;
  return (
    <View style={{ alignItems: "center", paddingVertical: 6 }}>
      <View
        onLayout={(e) => measure(e.nativeEvent.layout.width)}
        style={{
          flexDirection: "row",
          alignItems: "center",
          width: "96%",
          maxWidth: 440,
          height: 46,
        }}
      >
        {width > 0 && (
          <Animated.View
            pointerEvents="none"
            style={{
              position: "absolute",
              left: 2,
              top: 6,
              height: 34,
              width: slot - 4,
              borderRadius: 18,
              backgroundColor: "#292929",
              transform: [{ translateX: Animated.multiply(position, slot) }],
            }}
          />
        )}
        {[...modes, "Dump"].map((m) => (
          <Pressable
            key={m}
            accessibilityRole="button"
            accessibilityLabel={m === "Dump" ? "Photo Dump" : m}
            accessibilityState={{ selected: m === mode }}
            onPress={() => onSelect(m)}
            style={({ pressed }) => ({
              flex: 1,
              height: 46,
              justifyContent: "center",
              paddingHorizontal: 5,
              opacity: pressed ? 0.55 : 1,
            })}
          >
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              maxFontSizeMultiplier={1.15}
              style={{
                ...label,
                fontSize: 12,
                letterSpacing: 0.5,
                color: mode === m ? gold : "#dedee2",
              }}
            >
              {m.toUpperCase()}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
function Sheet({ children, style }) {
  const [entry] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const motion = Animated.timing(entry, {
      toValue: 1,
      duration: 245,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    motion.start();
    return () => motion.stop();
  }, [entry]);
  return (
    <Animated.View
      style={[
        style,
        {
          opacity: entry,
          transform: [
            {
              translateY: entry.interpolate({
                inputRange: [0, 1],
                outputRange: [70, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}
function Btn({ children, onPress, active }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        padding: 13,
        borderRadius: 32,
        backgroundColor: active ? gold : "#303033",
        margin: 3,
      }}
    >
      <Text style={[label, { color: active ? "#111111" : "white" }]}>
        {children}
      </Text>
    </Pressable>
  );
}
export default function App() {
  return (
    <SafeAreaProvider>
      <Snapzy />
    </SafeAreaProvider>
  );
}
function Snapzy() {
  const insets = useSafeAreaInsets();
  const [size, measure] = useState({ width: 0, height: 0 });
  const cropWidth = Math.min(size.width, size.height * 0.8);
  const cropHeight = cropWidth * 1.25;
  const [si, lang] = useState(false),
    [page, go] = useState(-2),
    [perm, ask] = useCameraPermissions();
  const [front, flip] = useState(false),
    [shot, preview] = useState(null),
    [pose, pick] = useState(-1),
    [ready, setReady] = useState(false);
  const cam = useRef(null),
    busy = useRef(false);
  useEffect(() => {
    store
      .multiGet(["lang", "guide"])
      .then(([[, l], [, v]]) => {
        lang(l === "si");
        go(v ? 3 : -1);
      })
      .catch(() => go(-1));
  }, []);
  const t = (en, s) => (si ? s : en);
  const language = (
    <Btn
      onPress={() => {
        lang(!si);
        store.setItem("lang", si ? "en" : "si");
      }}
    >
      {si ? "English" : "සිංහල"}
    </Btn>
  );
  function finish() {
    store.setItem("guide", "done");
    go(3);
  }
  const [refs, refPhoto] = useState([]),
    [order, rank] = useState([]),
    [portrait, frame] = useState(false);
  const [active, setActive] = useState(AppState.currentState !== "background"),
    [epoch, retry] = useState(0),
    [paused, pause] = useState(false);
  const [error, fail] = useState(""),
    [editing, edit] = useState(false);
  const poses = [
    ...samples,
    ...refs.map(({ uri }, i) => [
      { uri },
      "My pose " + (i + 1),
      "මගේ ඉරියව්ව " + (i + 1),
    ]),
  ];
  const library = [
    ...targets,
    ...sketches.map(([points]) => points),
    ...refs.map((r) => r.points),
  ];
  function recommend(points) {
    const sorted = usable(points) ? rankPoses(points, library) : [];
    rank(sorted);
    return sorted[0] ?? -1;
  }
  const box =
    portrait && cropWidth
      ? {
          position: "absolute",
          width: cropWidth,
          height: cropHeight,
          top: (size.height - cropHeight) / 2,
          left: (size.width - cropWidth) / 2,
        }
      : fill;

  const live = active && page === 3 && !shot && perm?.granted && !paused;
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      setActive(state === "active");
      if (state !== "active") setReady(false);
    });
    return () => sub.remove();
  }, []);
  useEffect(() => {
    fail("");
    if (!live) return;
    if (ready) return;
    const timeout = setTimeout(
      () =>
        fail(
          t(
            "Preview delayed. Try restart or Phone camera.",
            "කැමරාව ප්‍රමාදයි. Restart හෝ Phone camera ඔබන්න.",
          ),
        ),
      8000,
    );
    return () => clearTimeout(timeout);
  }, [live, epoch, ready]);
  useEffect(() => {
    if (ready && error) fail("");
  }, [ready, error]);
  function restart() {
    setReady(false);
    retry((i) => i + 1);
  }
  async function adjust(uri, action) {
    if (action === "square" || action === "portrait") {
      const { width: w, height: h } = await Image.getSize(uri);
      const ratio = action === "square" ? 1 : 0.8;
      const width = Math.min(w, Math.floor(h * ratio)),
        height = Math.min(h, Math.round(width / ratio));
      action = {
        crop: {
          width,
          height,
          originX: Math.floor((w - width) / 2),
          originY: Math.floor((h - height) / 2),
        },
      };
    }
    return (
      await manipulateAsync(uri, [action], {
        compress: 0.96,
        format: SaveFormat.JPEG,
      })
    ).uri;
  }
  const pinch = useRef(null);
  const [scale] = useState(() => new Animated.Value(1));
  const zoomNow = useRef(1);
  const [pressScale] = useState(() => new Animated.Value(1));
  const [curtain] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const id = scale.addListener(({ value }) => {
      zoomNow.current = value;
    });
    return () => {
      scale.removeListener(id);
      scale.stopAnimation();
    };
  }, [scale]);
  function selectZoom(value) {
    if (busy.current || scanning) return;
    Animated.timing(scale, {
      toValue: value,
      duration: 210,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }
  function pressShutter(toValue) {
    Animated.spring(pressScale, {
      toValue,
      speed: 38,
      bounciness: 3,
      useNativeDriver: true,
    }).start();
  }
  function changeMode(next) {
    if (!next || busy.current || scanning || pose >= 0) return;
    if (next === "Dump") return panelSet("Photo Dump");
    if (next === mode) return;
    modeSet(next);
    frame(next === "Portrait");
    tell("");
    curtain.setValue(0.36);
    Animated.timing(curtain, {
      toValue: 0,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }
  const swipe = useRef(null);
  function beginPinch(e) {
    const d = span(e);
    scale.stopAnimation();
    pinch.current = d ? { d, zoom: zoomNow.current } : null;
  }
  function movePinch(e) {
    const d = span(e);
    if (!d) {
      pinch.current = null;
      return;
    }
    if (!pinch.current) return beginPinch(e);
    scale.setValue(clampZoom((pinch.current.zoom * d) / pinch.current.d));
  }
  async function takeFrame(options) {
    scale.stopAnimation();
    const zoom = zoomNow.current;
    const photo = await cam.current.takePictureAsync(options);
    if (zoom === 1) return photo;
    try {
      return await manipulateAsync(
        photo.uri,
        [{ crop: centeredCrop(photo.width, photo.height, zoom) }],
        { compress: options.quality, format: SaveFormat.JPEG },
      );
    } finally {
      const file = new File(photo.uri);
      if (file.exists) file.delete();
    }
  }
  const [preset, setPreset] = useState("Original");
  async function review(uri) {
    if (portrait) {
      try {
        uri = await adjust(uri, "portrait");
      } catch (e) {
        Alert.alert("Crop", e.message);
      }
    }
    setPreset(look);
    setReady(false);
    keep(uri);
    preview(uri);
  }
  async function external(camera) {
    if (busy.current || scanning) return;
    busy.current = true;
    pause(true);
    setReady(false);
    try {
      await new Promise((resolve) => setTimeout(resolve, 350));
      const result = camera
        ? await Picker.launchCameraAsync({
            quality: 1,
            cameraType: front
              ? Picker.CameraType.front
              : Picker.CameraType.back,
          })
        : await Picker.launchImageLibraryAsync({
            mediaTypes: ["images"],
            allowsMultipleSelection: true,
            selectionLimit: 6,
            quality: 1,
          });
      if (result.canceled) return;
      const uri = result.assets[0].uri;
      if (camera) await review(uri);
      else {
        const added = [];
        for (const asset of result.assets.slice(0, 6)) {
          tell(t("Reading poses…", "ඉරියව් බලනවා…"));
          const { points } = await engine.current("scan", [asset.uri]);
          if (usable(points)) added.push({ uri: asset.uri, points });
        }
        if (added.length) {
          refPhoto(added);
          rank([]);
          pick(samples.length);
          side(false);
        }
        tell("");
        if (added.length < result.assets.length)
          Alert.alert(
            "Eagy",
            t(
              "Skipped unclear poses. Choose solo shots showing eyes and shoulders.",
              "අපැහැදිලි රූප මඟ හැරියා. ඇස් සහ උරහිස් පෙනෙන තනි රූප තෝරන්න.",
            ),
          );
      }
    } catch (e) {
      Alert.alert("Snapzy", e.message);
    } finally {
      pause(false);
      busy.current = false;
    }
  }
  const engine = useRef(),
    token = useRef(0),
    [panel, panelSet] = useState(""),
    [flash, light] = useState(false),
    [grid, lines] = useState(true),
    [voice, sound] = useState(true),
    [info, tell] = useState(""),
    [scanning, scanState] = useState(false),
    [look, choose] = useState("Original"),
    [mode, modeSet] = useState("Photo"),
    [strip, collect] = useState([]),
    [last, keep] = useState(null),
    [delay, setDelay] = useState(0);
  const looks = ["Original", "Vivid", "Golden", "Y2K", "Film", "Noir"];
  const daily =
    Math.floor(
      (Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000,
    ) % samples.length;
  const moods = [
    [
      "Mirror",
      t(
        "Hold your phone just below eye level",
        "ෆෝන් එක ඇස් මට්ටමට ටිකක් පහළින් තියාගන්න",
      ),
    ],
    [
      "Couple",
      t(
        "Turn towards each other, shoulders close",
        "උරහිස් ළං කරගෙන එකිනෙකා දිහා බලන්න",
      ),
    ],
    [
      "Squad",
      t(
        "Stagger two rows and leave space at the edges",
        "පේළි දෙකට ඉඳලා දෙපැත්තට ඉඩ තියන්න",
      ),
    ],
    [
      "OOTD",
      t("Step back until your shoes are in frame", "සපත්තු පෙනෙන තුරු පස්සට යන්න"),
    ],
  ];
  function say(message, read = voice) {
    tell(message);
    if (read) {
      Speech.stop();
      Speech.speak(message, {
        language: si ? "si-LK" : "en-US",
        onError: () => sound(false),
      });
    }
  }
  useEffect(() => {
    if (Platform.OS !== "android") return;
    const back = BackHandler.addEventListener("hardwareBackPress", () => {
      if (panel) {
        panelSet("");
        return true;
      }
      if (scanning) {
        stopScan();
        return true;
      }
      if (shot) {
        if (!editing) preview(null);
        return true;
      }
      if (pose >= 0 && page === 3) {
        pick(-1);
        tell("");
        Speech.stop();
        return true;
      }
      return false;
    });
    return () => back.remove();
  }, [panel, scanning, shot, editing, pose, page]);
  function stopScan() {
    matchState(false);
    hold(false);
    token.current++;
    scanState(false);
    tell("");
    Speech.stop();
  }
  useEffect(() => {
    if (!live) {
      stopScan();
      setReady(false);
    }
  }, [live]);
  useEffect(
    () => () => {
      token.current++;
      Speech.stop();
    },
    [],
  );
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));
  const [matching, matchState] = useState(false);
  const [held, hold] = useState(false);
  const [left, side] = useState(false);
  const [attempt, progress] = useState(0);
  async function matchShot(smart = false) {
    if (!ready || !live) {
      Alert.alert(
        "Eagy",
        t(
          "Wait for the camera, then try again.",
          "කැමරාව සූදානම් වූ පසු නැවත උත්සාහ කරන්න.",
        ),
      );
      return;
    }
    if (scanning || busy.current || (!smart && pose < 0)) return;
    const id = ++token.current;
    scanState(true);
    progress(0);
    matchState(true);
    panelSet("");
    light(false);
    setDelay(0);
    if (mode === "Booth") {
      modeSet("Photo");
      frame(false);
    }
    if (smart) {
      pick(-1);
      side(false);
    }
    busy.current = true;
    let previous = "",
      lastSpoken = -Infinity,
      first = null;
    function guide(msg, priority = false) {
      tell(msg);
      const now = Date.now();
      if (
        !voice ||
        (!priority && now - lastSpoken < (msg === previous ? 5600 : 2500))
      )
        return;
      previous = msg;
      lastSpoken = now;
      say(msg);
    }
    try {
      tell(t("Reading the reference…", "රූපය පරීක්ෂා කරනවා…"));
      let target = smart ? null : library[pose];
      if (id !== token.current) return;
      if (!smart && !usable(target)) {
        guide(
          t(
            "Choose a photo with visible eyes and shoulders",
            "ඇස් සහ උරහිස් පෙනෙන රූපයක් තෝරන්න",
          ),
        );
        return;
      }
      const until = Date.now() + 45000;
      guide(
        smart
          ? t("Look at the camera", "කැමරාව දිහා බලන්න")
          : poses[pose][si ? 2 : 1],
        true,
      );
      for (let n = 0; n < 20 && Date.now() < until; n++) {
        await wait(first ? 420 : 680);
        if (id !== token.current || !cam.current) return;
        progress(n + 1);
        const sample = await takeFrame({
          quality: first ? 0.95 : 0.4,
          shutterSound: false,
        });
        let retained = false;
        try {
          if (id !== token.current) return;
          const data = await engine.current("scan", [sample.uri]);
          if (id !== token.current) return;
          if (!target) {
            if (data.brightness < 36 || data.brightness > 228) {
              guide(coach(data, si).hint);
              continue;
            }
            const index = recommend(data.points);
            if (index < 0) {
              guide(t("Show your eyes and shoulders", "ඇස් සහ උරහිස් පෙන්වන්න"));
              continue;
            }
            target = library[index];
            pick(index);
            guide(poses[index][si ? 2 : 1], true);
            await wait(2000);
            continue;
          }
          const result = evaluateHold(target, data, first, si);
          first = result.anchor;
          if (result.hint) {
            hold(false);
            guide(result.hint);
            continue;
          }
          if (!result.keep) {
            hold(true);
            guide(t("Hold still", "ඔහොම ඉන්න"), true);
            continue;
          }
          // Keep the checked frame rather than waiting for another shutter.
          retained = true;
          Speech.stop();
          await review(sample.uri);
          return;
        } finally {
          if (!retained) {
            const f = new File(sample.uri);
            if (f.exists) f.delete();
          }
        }
      }
      if (id === token.current)
        guide(
          t(
            "Try again or choose another pose",
            "ආයෙත් බලමු. නැත්නම් වෙනත් ඉරියව්වක් තෝරන්න",
          ),
          true,
        );
    } catch (e) {
      if (id === token.current) tell("Eagy · " + e.message);
    } finally {
      busy.current = false;
      if (id === token.current) {
        scanState(false);
        matchState(false);
        hold(false);
      }
    }
  }
  async function goAI(hand = false) {
    if (!ready || busy.current || scanning) return;
    const id = ++token.current;
    scanState(true);
    panelSet("");
    pick(-1);
    try {
      for (let n = 0; n < (hand ? 6 : 1); n++) {
        if (id !== token.current) return;
        tell(
          hand
            ? t("Raise one hand • sampling ", "අතක් ඉහළට ඔසවන්න • ") +
                (n + 1) +
                "/6"
            : t("Checking light & pose…", "ආලෝකය සහ ඉරියව්ව බලනවා…"),
        );
        await wait(hand ? 1150 : 180);
        if (id !== token.current || !cam.current) return;
        const temp = await takeFrame({
          quality: 0.36,
          shutterSound: false,
        });
        let result;
        try {
          const data = await engine.current("scan", [temp.uri]);
          result = coach(data, si);
          if (!hand && result.pose >= 0) {
            const index = recommend(data.points);
            if (index >= 0) {
              result.pose = index;
              result.hint = poses[index][si ? 2 : 1];
            } else {
              result.pose = -1;
              result.hint = t(
                "Show your eyes and shoulders",
                "ඇස් සහ උරහිස් පෙන්වන්න",
              );
            }
          }
        } finally {
          const f = new File(temp.uri);
          if (f.exists) f.delete();
        }
        if (id !== token.current) return;
        if (!hand) {
          pick(result.pose);
          side(false);
          say(result.hint);
          if (result.pose >= 0) panelSet("Poses");
          return;
        }
        if (result.raised) {
          say(t("Ready", "හරි"));
          for (let j = 3; j > 0; j--) {
            if (id !== token.current) return;
            tell(String(j));
            await wait(1000);
          }
          if (id === token.current) await capture();
          return;
        }
      }
      say(
        t(
          "No hand detected. Try again.",
          "අත හඳුනාගන්න බැරි වුණා. නැවත උත්සාහ කරන්න.",
        ),
      );
    } catch (e) {
      if (id === token.current) tell("Eagy · " + e.message);
    } finally {
      if (id === token.current) scanState(false);
    }
  }
  async function checkPhoto(uri = shot, automatic = false) {
    if (editing) return;
    edit(true);
    try {
      const data = await engine.current("scan", [uri]);
      if (automatic) return autoTone(data);
      const message = coach(data, si).hint;
      Alert.alert("✦ Eagy", message);
      if (voice) Speech.speak(message, { language: si ? "si-LK" : "en-US" });
    } catch (e) {
      if (automatic) throw e;
      Alert.alert("Eagy", e.message);
    } finally {
      edit(false);
    }
  }
  async function dump(single = false) {
    if (busy.current || scanning) return;
    busy.current = true;
    pause(true);
    setReady(false);
    panelSet("");
    try {
      const result = await Picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsMultipleSelection: !single,
        selectionLimit: single ? 1 : 9,
        orderedSelection: !single,
      });
      if (result.canceled) return;
      if (single) {
        const { uri } = await manipulateAsync(result.assets[0].uri, [], {
          format: SaveFormat.JPEG,
          compress: 0.98,
        });
        setPreset("Original");
        keep(uri);
        preview(uri);
        return;
      }
      if (result.assets.length < 2)
        return Alert.alert(
          "Photo Dump",
          t("Choose 2–9 photos", "ෆොටෝ 2–9 තෝරන්න"),
        );
      const output = await engine.current(
        "collage",
        result.assets.slice(0, 9).map((x) => x.uri),
      );

      setPreset("Original");
      preview(output);
      keep(output);
    } catch (e) {
      Alert.alert("Snapzy", e.message);
    } finally {
      pause(false);
      busy.current = false;
    }
  }
  const icon = (name, fn, on = false) => (
    <Pressable
      accessibilityLabel={name}
      onPress={fn}
      style={({ pressed }) => ({
        opacity: pressed ? 0.6 : 1,
        transform: [{ scale: pressed ? 0.92 : 1 }],
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor:
          name === "camera-reverse-outline" || name === "images-outline"
            ? "#303033"
            : on
              ? "#ffd60a1c"
              : "transparent",
      })}
    >
      <Ionicons
        name={name}
        size={name === "camera-reverse-outline" ? 27 : 22}
        color={on ? gold : "white"}
      />
    </Pressable>
  );
  const pill = (symbol, text, fn, accent = false) => (
    <Pressable
      accessibilityLabel={text}
      onPress={fn}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: size.width < 355 ? 4 : 6,
        height: 40,
        paddingHorizontal: size.width < 355 ? 8 : 12,
        borderRadius: 24,
        borderWidth: 1,
        borderColor: accent ? "#ffd60a55" : "#ffffff30",
        backgroundColor: accent ? "#242425ef" : "#101012bc",
        opacity: pressed ? 0.7 : 1,
      })}
    >
      {text === "EAGY" ? (
        <Image
          source={require("./eagy.png")}
          style={{ width: 23, height: 23, borderRadius: 12 }}
        />
      ) : (
        <Ionicons name={symbol} size={16} color={accent ? gold : "white"} />
      )}
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.1}
        style={{ ...label, fontSize: 12, color: accent ? gold : "white" }}
      >
        {text}
      </Text>
    </Pressable>
  );
  const chip = (text, fn, on = false) => (
    <Pressable
      key={text}
      onPress={fn}
      style={{
        paddingHorizontal: 14,
        paddingVertical: 11,
        margin: 3,
        borderRadius: 24,
        backgroundColor: on ? "#373321" : "#303033",
        borderWidth: 1,
        borderColor: on ? gold : "#ffffff12",
      }}
    >
      <Text style={{ ...label, color: on ? gold : "white", fontSize: 13 }}>
        {text}
      </Text>
    </Pressable>
  );
  function selectPose(i) {
    pick(i);
    side(false);
    panelSet("");
    say(poses[i][si ? 2 : 1]);
  }

  async function timed() {
    const id = ++token.current;
    scanState(true);
    for (let i = 3; i > 0; i--) {
      if (id !== token.current) return;
      tell(String(i));
      await wait(1000);
    }
    if (id === token.current) {
      scanState(false);
      tell("");
      await capture();
    }
  }
  async function capture() {
    if (!ready || busy.current || !cam.current) return;
    busy.current = true;
    try {
      tell(t("Processing…", "සකසමින්…"));
      const photo = await takeFrame({ quality: 0.95 });
      if (photo) {
        let uri = photo.uri;
        if (mode === "Booth") {
          const photos = [...strip, uri];
          if (photos.length < 4) {
            tell("");
            collect(photos);
            return;
          }
          uri = await engine.current("collage", photos);
          collect([]);
        }
        await review(uri);
      }
    } catch (e) {
      Alert.alert("Snapzy", e.message);
    } finally {
      tell("");
      busy.current = false;
    }
  }
  const tips = [
    t("Choose a pose from the photo cards.", "කාඩ් එකකින් ඉරියව්වක් තෝරන්න."),
    t("Pick a pose, then tap Auto shot.", "ඉරියව්ව තෝරලා Auto shot ඔබන්න."),
    t("Tap the white circle to take a photo.", "ෆොටෝ එක ගන්න සුදු රවුම ඔබන්න."),
  ];
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: "#000000" }}>
      <StatusBar barStyle="light-content" />
      {page === -2 ? null : page < 3 ? (
        <ImageBackground source={poses[0][0]} style={{ flex: 1 }}>
          <View
            style={{
              flex: 1,
              backgroundColor: "#27051480",
              justifyContent: "space-between",
              padding: 18,
            }}
          >
            <View style={row}>
              <Image
                source={require("./eagy.png")}
                style={{
                  width: 78,
                  height: 78,
                  borderRadius: 20,
                  marginBottom: 14,
                }}
              />
              <Text style={[label, { color: gold }]}>EAGY / SNAPZY</Text>
              {language}
            </View>
            <View
              style={{
                backgroundColor: "#230914eb",
                padding: 20,
                borderRadius: 30,
              }}
            >
              <Text style={{ fontSize: 38, fontWeight: "900", color: gold }}>
                {page < 0 ? "Snapzy." : "Eagy  ·  " + (page + 1) + "/3"}
              </Text>
              <Text
                style={{ color: "white", fontSize: 17, marginVertical: 18 }}
              >
                {page < 0
                  ? t("Your vibe. Your shot.", "ඔයාගේ විදිහට ෆොටෝ ගමු.")
                  : tips[page]}
              </Text>
              <Btn
                active
                onPress={() => (page === 2 ? finish() : go(page + 1))}
              >
                {page < 0 ? t("Try demo", "අත්හදා බලන්න") : t("Next", "ඊළඟ")}
              </Btn>
              {page >= 0 && <Btn onPress={finish}>{t("Skip", "මඟ හරින්න")}</Btn>}
            </View>
          </View>
        </ImageBackground>
      ) : shot ? (
        <Editor
          uri={shot}
          preset={preset}
          si={si}
          onClose={() => preview(null)}
          onCheck={checkPhoto}
          onKeep={(path) => {
            keep(path);
          }}
          onBusy={edit}
        />
      ) : !perm?.granted ? (
        <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
          {language}
          <Btn
            active
            onPress={() => (perm?.canAskAgain ? ask() : Linking.openSettings())}
          >
            {t("Allow camera access", "කැමරාවට අවසර දෙන්න")}
          </Btn>
        </View>
      ) : (
        <>
          {matching ? (
            <View style={{ ...row, height: 54 }}>
              <Text style={{ ...label, color: held ? "#71f1a9" : gold }}>
                ✦ EAGY • {held ? "1 / 2" : "AUTO"}
              </Text>
              <Text style={{ ...label, color: gold }}>{attempt}/20</Text>
            </View>
          ) : (
            <View
              style={{
                ...row,
                paddingVertical: 6,
                paddingHorizontal: 12,
                justifyContent: "space-between",
              }}
            >
              {icon(
                flash ? "flash" : "flash-off-outline",
                () => light(!flash),
                flash,
              )}
              {icon(
                delay ? "timer" : "timer-outline",
                () => setDelay(delay ? 0 : 3),
                delay,
              )}
              {pill("sparkles", "EAGY", () => panelSet("Eagy"), true)}
              {pose >= 0
                ? icon(
                    voice ? "volume-high" : "volume-mute",
                    () => {
                      sound(!voice);
                      if (voice) Speech.stop();
                      else say(t("Voice on", "හඬ සක්‍රියයි"), true);
                    },
                    voice,
                  )
                : icon("grid-outline", () => lines(!grid), grid)}
              {icon("options-outline", () => panelSet("Settings"))}
            </View>
          )}
          <View
            testID="viewfinder"
            onStartShouldSetResponderCapture={(e) =>
              !scanning && !busy.current && span(e) > 0
            }
            onMoveShouldSetResponderCapture={(e) =>
              !scanning && !busy.current && span(e) > 0
            }
            onResponderGrant={beginPinch}
            onResponderMove={movePinch}
            onResponderRelease={() => (pinch.current = null)}
            onResponderTerminate={() => (pinch.current = null)}
            onLayout={({
              nativeEvent: {
                layout: { width, height },
              },
            }) =>
              measure((old) =>
                old.width === width && old.height === height
                  ? old
                  : { width, height },
              )
            }
            collapsable={false}
            style={{
              flex: 1,
              position: "relative",
              overflow: "hidden",
              borderRadius: 18,
              backgroundColor: "#111",
            }}
          >
            {live && (
              <Animated.View style={[fill, { transform: [{ scale }] }]}>
                <CameraView
                  ref={cam}
                  key={epoch}
                  facing={front ? "front" : "back"}
                  flash={!matching && flash ? "on" : "off"}
                  zoom={0}
                  mirror={front}
                  onCameraReady={() => setReady(true)}
                  onMountError={(e) => {
                    setReady(false);
                    fail(e.message);
                  }}
                  style={fill}
                />
              </Animated.View>
            )}
            <Animated.View
              pointerEvents="none"
              style={[fill, { backgroundColor: "black", opacity: curtain }]}
            />
            <View
              style={fill}
              accessible={false}
              onStartShouldSetResponder={() =>
                pose < 0 && !scanning && !busy.current
              }
              onResponderGrant={({ nativeEvent: e }) => {
                swipe.current = { x: e.pageX, y: e.pageY };
              }}
              onResponderMove={({ nativeEvent: e }) => {
                if (e.touches.length > 1) swipe.current = null;
              }}
              onResponderTerminate={() => {
                swipe.current = null;
              }}
              onResponderRelease={({ nativeEvent: e }) => {
                const start = swipe.current;
                swipe.current = null;
                if (start)
                  changeMode(
                    swipeMode(mode, e.pageX - start.x, e.pageY - start.y),
                  );
              }}
            />
            <View
              pointerEvents="box-none"
              style={fill}
              testID="camera-controls"
            >
              {portrait && cropWidth > 0 && (
                <View
                  pointerEvents="none"
                  style={{
                    ...fill,
                    borderColor: "#000a",
                    borderTopWidth: (size.height - cropHeight) / 2,
                    borderBottomWidth: (size.height - cropHeight) / 2,
                    borderLeftWidth: (size.width - cropWidth) / 2,
                    borderRightWidth: (size.width - cropWidth) / 2,
                  }}
                />
              )}
              <View pointerEvents="none" testID="framing" style={box}>
                {grid &&
                  [33.33, 66.67].map((v) => (
                    <React.Fragment key={v}>
                      <View
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          top: v + "%",
                          width: "100%",
                          height: StyleSheet.hairlineWidth,
                          backgroundColor: "#ffffff55",
                        }}
                      />
                      <View
                        pointerEvents="none"
                        style={{
                          position: "absolute",
                          left: v + "%",
                          height: "100%",
                          width: StyleSheet.hairlineWidth,
                          backgroundColor: "#ffffff55",
                        }}
                      />
                    </React.Fragment>
                  ))}
                {portrait && (
                  <View
                    style={{
                      ...fill,
                      borderWidth: StyleSheet.hairlineWidth,
                      borderColor: "#ffda89aa",
                    }}
                  />
                )}
              </View>
              {mode === "Booth" && !info && !error && (
                <View
                  style={{
                    alignSelf: "center",
                    marginTop: 12,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    backgroundColor: "#090909ba",
                    borderRadius: 22,
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                  }}
                >
                  {[0, 1, 2, 3].map((n) =>
                    strip[n] ? (
                      <Image
                        key={n}
                        source={{ uri: strip[n] }}
                        style={{ width: 22, height: 26, borderRadius: 4 }}
                      />
                    ) : (
                      <View
                        key={n}
                        style={{
                          width: 15,
                          height: 19,
                          borderRadius: 3,
                          borderWidth: 1,
                          borderColor: n === strip.length ? gold : "#ffffff66",
                        }}
                      />
                    ),
                  )}
                  <Text style={{ ...label, fontSize: 12 }}>
                    {" "}
                    {strip.length}/4
                  </Text>
                  {strip.length > 0 && (
                    <Pressable
                      hitSlop={8}
                      onPress={() => collect((old) => old.slice(0, -1))}
                    >
                      <Ionicons name="arrow-undo" color="white" size={18} />
                    </Pressable>
                  )}
                </View>
              )}
              {!ready && !error && live && (
                <View
                  pointerEvents="none"
                  style={{
                    ...fill,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <Text style={label}>
                    {t("Opening camera…", "කැමරාව අරිනවා…")}
                  </Text>
                </View>
              )}
              {pose >= 0 && (
                <Pressable
                  accessibilityLabel="Move reference to other corner"
                  onPress={() => side(!left)}
                  style={{
                    position: "absolute",
                    top: 12,
                    [left ? "left" : "right"]: 10,
                    width: 58,
                    height: 78,
                    backgroundColor: "#111",
                    borderColor: held ? "#71f1a9" : gold,
                    borderWidth: 1.5,
                    borderRadius: 12,
                    overflow: "hidden",
                  }}
                >
                  {poses[pose][0] ? (
                    <Image
                      resizeMode="contain"
                      source={poses[pose][0]}
                      style={{ width: "100%", height: "100%" }}
                    />
                  ) : (
                    <Figure points={library[pose]} w={55} h={75} />
                  )}
                </Pressable>
              )}
              {error || info ? (
                <Pressable
                  onPress={() => {
                    if (error) {
                      restart();
                      return;
                    }
                    if (!matching) scanning ? stopScan() : tell("");
                  }}
                  style={{
                    alignSelf: "center",
                    maxWidth: pose >= 0 ? "57%" : "92%",
                    margin: 12,
                    padding: 12,
                    borderRadius: 26,
                    backgroundColor: "#101012e6",
                    borderWidth: 1,
                    borderColor: "#ffffff25",
                  }}
                >
                  <Text style={{ ...label, fontSize: 13 }}>
                    ✦ {error ? t("Restart camera", "කැමරාව නැවත අරඹන්න") : info}
                    {scanning && !matching ? "   ×" : ""}
                  </Text>
                </Pressable>
              ) : null}
              <View style={{ marginTop: "auto" }}>
                {pose >= 0 ? (
                  <View style={row}>
                    {scanning ? (
                      matching ? null : (
                        chip(t("Stop", "නවත්වන්න") + " ×", stopScan, true)
                      )
                    ) : (
                      <>
                        {icon("chevron-forward", () =>
                          selectPose(
                            order.length
                              ? order[(order.indexOf(pose) + 1) % order.length]
                              : (pose + 1) % poses.length,
                          ),
                        )}
                        {chip(
                          "✦  Auto shot",
                          () => {
                            if (mode === "Booth") {
                              modeSet("Photo");
                              frame(false);
                            }
                            light(false);
                            setDelay(0);
                            matchShot();
                          },
                          true,
                        )}
                        {icon("close", () => {
                          pick(-1);
                          tell("");
                          Speech.stop();
                        })}
                      </>
                    )}
                  </View>
                ) : (
                  <View
                    style={{
                      ...row,
                      justifyContent: "space-between",
                      paddingHorizontal: 16,
                      paddingBottom: 16,
                    }}
                  >
                    <Pressable
                      accessibilityLabel={look === "Original" ? "Vibes" : look}
                      accessibilityRole="button"
                      onPress={() => panelSet("Vibes")}
                      style={({ pressed }) => [
                        glassButton,
                        { opacity: pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Ionicons
                        name="color-filter-outline"
                        size={23}
                        color={look === "Original" ? "white" : gold}
                      />
                    </Pressable>
                    <ZoomBar scale={scale} onSelect={selectZoom} />
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={scanning ? "Stop" : "AI Pose"}
                      onPress={scanning ? stopScan : () => panelSet("Poses")}
                      style={({ pressed }) => [
                        glassButton,
                        { opacity: pressed ? 0.6 : 1 },
                      ]}
                    >
                      <Ionicons
                        name={scanning ? "stop" : "body-outline"}
                        size={23}
                        color={gold}
                      />
                    </Pressable>
                  </View>
                )}
              </View>
            </View>
          </View>
          {pose >= 0 ? (
            <View style={{ ...row, paddingHorizontal: 15, minHeight: 60 }}>
              <Text style={{ ...label, fontSize: 12, color: "#ffda96" }}>
                {matching
                  ? t("Tap the square to stop", "නවත්වන්න කොටුව ඔබන්න")
                  : t(
                      "Up to 20 checks • hold for 2 matches",
                      "Auto shot • රූප 20ක් දක්වා බලයි • දෙවරක් ගළපයි",
                    )}
              </Text>
            </View>
          ) : (
            <ModeRail mode={mode} onSelect={changeMode} />
          )}
          <View
            style={{
              ...row,
              justifyContent: "space-between",
              paddingHorizontal: 32,
              paddingBottom: 12,
            }}
          >
            {matching ? (
              <View style={{ width: 44 }} />
            ) : last ? (
              <Pressable
                onPress={() => {
                  setReady(false);

                  setPreset("Original");
                  preview(last);
                }}
              >
                <Image
                  source={{ uri: last }}
                  style={{
                    width: 44,
                    height: 44,
                    borderRadius: 10,
                    borderWidth: 1,
                    borderColor: "#ffffff42",
                  }}
                />
              </Pressable>
            ) : (
              icon("images-outline", () => panelSet("Photo Dump"))
            )}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={matching ? "Stop" : "Capture"}
              onPressIn={() => pressShutter(0.84)}
              onPressOut={() => pressShutter(1)}
              disabled={!matching && (!ready || scanning)}
              onPress={() =>
                matching ? stopScan() : delay ? timed() : capture()
              }
              style={{
                borderWidth: 3,
                borderColor: ready ? "white" : "gray",
                borderRadius: 42,
                padding: 4,
              }}
            >
              <Animated.View
                style={{
                  width: 66,
                  height: 66,
                  borderRadius: matching ? 10 : 33,
                  transform: [{ scale: matching ? 0.55 : pressScale }],
                  backgroundColor: matching
                    ? "#ff453a"
                    : scanning
                      ? gold
                      : "white",
                }}
              />
            </Pressable>
            {matching ? (
              <View style={{ width: 44 }} />
            ) : (
              icon("camera-reverse-outline", () => {
                stopScan();
                setReady(false);
                flip(!front);
                scale.setValue(1);
              })
            )}
          </View>
          {!!panel && (
            <View
              style={{
                ...fill,
                zIndex: 50,
                justifyContent: "flex-end",
                backgroundColor: "#0008",
              }}
            >
              <Pressable
                style={fill}
                accessibilityLabel="Dismiss"
                onPress={() => panelSet("")}
              />
              <Sheet
                key={panel}
                style={{
                  maxHeight: "82%",
                  paddingHorizontal: 17,
                  paddingTop: 9,
                  paddingBottom: Math.max(insets.bottom + 12, 22),
                  borderTopLeftRadius: 28,
                  borderTopRightRadius: 28,
                  backgroundColor: "#1c1c1e",
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: "#ffffff33",
                }}
              >
                <View
                  style={{
                    alignSelf: "center",
                    width: 36,
                    height: 5,
                    borderRadius: 3,
                    backgroundColor: "#55555a",
                  }}
                />{" "}
                <View style={{ ...row, justifyContent: "space-between" }}>
                  <Text style={{ ...label, fontSize: 21 }}>
                    {panel === "Poses"
                      ? "AI Pose"
                      : panel === "Eagy"
                        ? "Eagy"
                        : panel}
                  </Text>
                  {icon("close", () => panelSet(""))}
                </View>
                <ScrollView>
                  {panel === "Photo Dump" && (
                    <View style={{ gap: 15, paddingVertical: 10 }}>
                      <View style={{ ...row, justifyContent: "center" }}>
                        {[0, 1, 2].map((i) => (
                          <Image
                            key={i}
                            source={samples[i][0]}
                            style={{
                              width: 84,
                              height: 105,
                              borderRadius: 10,
                              borderColor: "#fff2dc",
                              borderWidth: 3,
                              transform: [{ rotate: (i - 1) * 9 + "deg" }],
                            }}
                          />
                        ))}
                      </View>
                      <Text style={{ ...label, lineHeight: 22, color: "#ddd" }}>
                        {t(
                          "Pick 2–9 photos to make a collage. Review it before sharing.",
                          "ෆොටෝ 2–9ක් තෝරලා කොලාජ් එකක් හදන්න. Share කරන්න කලින් බලන්න පුළුවන්.",
                        )}
                      </Text>
                      <Btn onPress={() => dump(true)}>
                        {t("Edit one photo", "ෆොටෝ එකක් සකසන්න")}
                      </Btn>
                      <Btn active onPress={() => dump(false)}>
                        {t("Choose photos", "ෆොටෝ තෝරන්න")}
                      </Btn>
                    </View>
                  )}
                  {panel === "Settings" && (
                    <>
                      {language}
                      <Btn onPress={() => dump(true)}>
                        {t("Edit a photo", "ෆොටෝ එකක් සකසන්න")}
                      </Btn>
                      <Btn
                        onPress={() => {
                          panelSet("");
                          go(0);
                          setReady(false);
                        }}
                      >
                        Guide
                      </Btn>
                      <Btn
                        onPress={() => {
                          restart();
                          panelSet("");
                        }}
                      >
                        Restart camera
                      </Btn>
                      <Btn
                        onPress={() => {
                          panelSet("");
                          external(true);
                        }}
                      >
                        Phone camera
                      </Btn>
                    </>
                  )}
                  {panel === "Vibes" && (
                    <>
                      <Text style={label}>
                        {t("Applied after capture", "ෆොටෝ එක ගත් පසු යෙදේ")}
                      </Text>
                      <View style={{ ...row, flexWrap: "wrap" }}>
                        {looks.map((l) =>
                          chip(
                            l,
                            () => {
                              choose(l);
                              panelSet("");
                            },
                            look === l,
                          ),
                        )}
                      </View>
                    </>
                  )}
                  {(panel === "Eagy" || panel === "Poses") && (
                    <>
                      <Text
                        style={{
                          color: "#c7c7cc",
                          lineHeight: 21,
                          marginBottom: 8,
                        }}
                      >
                        {t(
                          "Eagy picks a solo pose, guides you and captures after two steady matches. Up to 20 on-device checks.",
                          "Eagy ඉරියව්වක් තෝරා උපදෙස් දෙයි. රූප 20ක් දක්වා බලලා දෙවරක් ගැළපුණාම ෆොටෝ එක ගන්නවා.",
                        )}
                      </Text>
                      <Btn active onPress={() => matchShot(true)}>
                        {t("✦ Guide me & capture", "✦ මඟ පෙන්වා ෆොටෝ එක ගන්න")}
                      </Btn>
                      <View style={{ ...row, flexWrap: "wrap" }}>
                        {chip(t("Suggest", "යෝජනා"), () => goAI())}
                        {chip("Hands-free", () => goAI(true))}
                        {icon(
                          voice ? "volume-high" : "volume-mute",
                          () => {
                            sound(!voice);
                            if (!voice) say(t("Voice on", "හඬ සක්‍රියයි"), true);
                            else Speech.stop();
                          },
                          voice,
                        )}
                      </View>
                      <Text style={{ color: gold, fontSize: 12, marginTop: 8 }}>
                        {order.length
                          ? t(
                              "Best fits first · tap a pose to hear the cue",
                              "ගැළපෙනම ඉරියව් මුලින් • උපදෙස අහන්න රූපය ඔබන්න",
                            )
                          : t("Pose library", "ඉරියව් එකතුව")}
                      </Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        snapToInterval={130}
                        decelerationRate="fast"
                        key={order.join(",")}
                      >
                        {(order.length
                          ? order
                          : [
                              daily,
                              ...poses
                                .map((_, i) => i)
                                .filter((i) => i !== daily),
                            ]
                        ).map((i) => (
                          <Pressable
                            key={i}
                            onPress={() => selectPose(i)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: i === pose }}
                            style={({ pressed }) => ({
                              width: 120,
                              margin: 5,
                              opacity: pressed ? 0.7 : 1,
                            })}
                          >
                            <View
                              style={{
                                backgroundColor: "#111113",
                                borderRadius: 15,
                                overflow: "hidden",
                              }}
                            >
                              {" "}
                              {poses[i][0] ? (
                                <Image
                                  resizeMode="contain"
                                  source={poses[i][0]}
                                  style={{
                                    width: 120,
                                    height: 154,
                                    borderRadius: 15,
                                  }}
                                />
                              ) : (
                                <Figure points={library[i]} w={120} h={154} />
                              )}
                              {i === pose && (
                                <View
                                  pointerEvents="none"
                                  style={[
                                    fill,
                                    {
                                      borderRadius: 15,
                                      borderWidth: 2,
                                      borderColor: gold,
                                    },
                                  ]}
                                />
                              )}
                            </View>
                            <Text
                              style={{
                                ...label,
                                fontSize: 12,
                                marginTop: 6,
                                color:
                                  i === pose || i === order[0]
                                    ? gold
                                    : "#ebebf5",
                              }}
                            >
                              {order.indexOf(i) >= 0 && order.indexOf(i) < 3
                                ? "✦ " + (order.indexOf(i) + 1) + " · "
                                : i === daily
                                  ? "✦ "
                                  : ""}
                              {poses[i][si ? 2 : 1]}
                            </Text>
                          </Pressable>
                        ))}
                      </ScrollView>
                      <View style={{ ...row, flexWrap: "wrap" }}>
                        {moods.map(([m, h]) =>
                          chip(m, () => {
                            pick(-1);
                            say(h);
                            panelSet("");
                          }),
                        )}
                      </View>
                      <Btn
                        active
                        onPress={() => {
                          panelSet("");
                          external(false);
                        }}
                      >
                        {t("+ Gallery poses · up to 6", "+ ගැලරියෙන් රූප 6ක් දක්වා")}
                      </Btn>
                      <Btn
                        onPress={() =>
                          Linking.openURL(
                            "https://www.pinterest.com/search/pins/?q=photography%20pose%20ideas",
                          ).catch((e) => Alert.alert(e.message))
                        }
                      >
                        Pinterest ↗
                      </Btn>
                      <Text
                        style={{
                          color: "#ddd",
                          fontSize: 12,
                          textAlign: "center",
                        }}
                      >
                        {t(
                          "Save a pose to your phone, then select it above. New picks replace this session’s imports.",
                          "රූපය දුරකථනයට save කර ගැලරියෙන් තෝරන්න. අලුත් රූප තේරූ විට පෙර තේරීම් ඉවත් වේ.",
                        )}
                      </Text>
                    </>
                  )}
                </ScrollView>
              </Sheet>
            </View>
          )}
        </>
      )}
      <Engine ref={engine} />
    </SafeAreaView>
  );
}
