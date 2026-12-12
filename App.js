import React, { useState, useRef, useEffect } from "react";
import {
  View,
  Text,
  Pressable,
  Image,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Alert,
  Linking,
  StatusBar,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { CameraView, useCameraPermissions } from "expo-camera";
import * as Sharing from "expo-sharing";
import store from "@react-native-async-storage/async-storage";
const poses = [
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
];
const gold = "#ffbf48",
  fill = StyleSheet.absoluteFillObject;
const row = {
  flexDirection: "row",
  alignItems: "center",
  justifyContent: "space-evenly",
  paddingVertical: 9,
};
const label = { color: "white", fontWeight: "600", textAlign: "center" };
function Btn({ children, onPress, active }) {
  return (
    <Pressable
      onPress={onPress}
      style={{
        padding: 13,
        borderRadius: 32,
        backgroundColor: active ? gold : "#311924ed",
        margin: 3,
      }}
    >
      <Text style={[label, { color: active ? "#310b18" : "white" }]}>
        {children}
      </Text>
    </Pressable>
  );
}
export default function App() {
  const [si, lang] = useState(false),
    [page, go] = useState(-2),
    [perm, ask] = useCameraPermissions();
  const [front, flip] = useState(false),
    [shot, preview] = useState(null),
    [pose, pick] = useState(-1),
    [open, show] = useState(false),
    [ghost, toggle] = useState(false),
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
  async function capture() {
    if (!ready || busy.current || !cam.current) return;
    busy.current = true;
    try {
      const photo = await cam.current.takePictureAsync({ quality: 0.95 });
      if (photo) {
        setReady(false);
        preview(photo.uri);
      }
    } catch (e) {
      Alert.alert("Snapzy", e.message);
    } finally {
      busy.current = false;
    }
  }
  const tips = [
    t("Choose a pose from the photo cards.", "කාඩ් එකකින් ඉරියව්වක් තෝරන්න."),
    t("Tap Overlay to line up your pose.", "ඉරියව්ව ගළපන්න Overlay ඔබන්න."),
    t("Tap the white circle to take a photo.", "ෆොටෝ එක ගන්න සුදු රවුම ඔබන්න."),
  ];
  return (
    <SafeAreaProvider>
      <SafeAreaView style={{ flex: 1, backgroundColor: "#090708" }}>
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
                <Text style={[label, { color: gold }]}>✦ EAGY / SNAPZY</Text>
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
                {page >= 0 && (
                  <Btn onPress={finish}>{t("Skip", "මඟ හරින්න")}</Btn>
                )}
              </View>
            </View>
          </ImageBackground>
        ) : shot ? (
          <>
            <Image
              source={{ uri: shot }}
              style={{ flex: 1 }}
              resizeMode="contain"
            />
            <View style={row}>
              <Btn onPress={() => preview(null)}>
                {t("Retake", "නැවත ගන්න")}
              </Btn>
              <Btn
                active
                onPress={() =>
                  Sharing.shareAsync(shot).catch((e) => Alert.alert(e.message))
                }
              >
                {t("Share", "බෙදාගන්න")}
              </Btn>
            </View>
          </>
        ) : !perm?.granted ? (
          <View style={{ flex: 1, justifyContent: "center", padding: 24 }}>
            {language}
            <Btn
              active
              onPress={() =>
                perm?.canAskAgain ? ask() : Linking.openSettings()
              }
            >
              {t("Allow camera access", "කැමරාවට අවසර දෙන්න")}
            </Btn>
          </View>
        ) : (
          <>
            <View style={row}>
              {language}
              <Text style={[label, { color: gold }]}>✦ EAGY</Text>
              <Btn onPress={() => go(0)}>{t("Guide", "උදව්")}</Btn>
            </View>
            <View style={{ flex: 1, overflow: "hidden" }}>
              <CameraView
                ref={cam}
                key={String(front)}
                facing={front ? "front" : "back"}
                onCameraReady={() => setReady(true)}
                onMountError={(e) => Alert.alert(e.message)}
                style={fill}
              />
              {pose >= 0 && (
                <>
                  <Image
                    source={poses[pose][0]}
                    style={
                      ghost
                        ? [
                            fill,
                            { width: "100%", height: "100%", opacity: 0.34 },
                          ]
                        : {
                            position: "absolute",
                            top: 68,
                            right: 12,
                            width: 94,
                            height: 134,
                            borderRadius: 16,
                            borderColor: gold,
                            borderWidth: 2,
                          }
                    }
                  />
                  <Text
                    style={[
                      label,
                      {
                        alignSelf: "center",
                        marginTop: 10,
                        padding: 12,
                        borderRadius: 22,
                        backgroundColor: "#190910cc",
                      },
                    ]}
                  >
                    {poses[pose][si ? 2 : 1]}
                  </Text>
                  <View style={[row, { marginTop: "auto" }]}>
                    <Btn onPress={() => toggle(!ghost)}>
                      {ghost ? "Mini" : "Overlay"}
                    </Btn>
                    <Btn onPress={() => pick((pose + 1) % poses.length)}>
                      {t("Next", "ඊළඟ")} →
                    </Btn>
                    <Btn onPress={() => pick(-1)}>✕</Btn>
                  </View>
                </>
              )}
              {open && (
                <View
                  style={{
                    position: "absolute",
                    bottom: 0,
                    width: "100%",
                    backgroundColor: "#250913ef",
                    padding: 12,
                    borderTopLeftRadius: 24,
                    borderTopRightRadius: 24,
                  }}
                >
                  <Text style={[label, { color: gold }]}>
                    {t("Swipe to choose a pose", "ඉරියව්වක් තෝරන්න")}
                  </Text>
                  <ScrollView horizontal>
                    {poses.map(([src, en, s], i) => (
                      <Pressable
                        key={i}
                        onPress={() => {
                          pick(i);
                          show(false);
                        }}
                        style={{ width: 130, margin: 6 }}
                      >
                        <Image
                          source={src}
                          style={{
                            width: 130,
                            height: 156,
                            borderRadius: 16,
                            marginBottom: 6,
                          }}
                        />
                        <Text style={label}>{t(en, s)}</Text>
                      </Pressable>
                    ))}
                  </ScrollView>
                </View>
              )}
            </View>
            <View style={row}>
              <Btn active={open || pose >= 0} onPress={() => show(!open)}>
                {t("Poses", "ඉරියව්")}
              </Btn>
              <Pressable
                accessibilityLabel="Capture"
                disabled={!ready}
                onPress={capture}
                style={{
                  borderWidth: 3,
                  borderColor: ready ? "white" : "gray",
                  borderRadius: 40,
                  padding: 4,
                }}
              >
                <View
                  style={{
                    width: 58,
                    height: 58,
                    borderRadius: 30,
                    backgroundColor: "white",
                  }}
                />
              </Pressable>
              <Btn
                onPress={() => {
                  setReady(false);
                  flip(!front);
                }}
              >
                {t("Flip", "හරවන්න")}
              </Btn>
            </View>
          </>
        )}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}
