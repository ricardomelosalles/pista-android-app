import pathlib
import re
import shutil

# ---------- Manifesto ----------
manifest = pathlib.Path("android/app/src/main/AndroidManifest.xml")
content = manifest.read_text()

permissions = [
    "android.permission.ACCESS_FINE_LOCATION",
    "android.permission.ACCESS_COARSE_LOCATION",
    "android.permission.FOREGROUND_SERVICE",
    "android.permission.FOREGROUND_SERVICE_LOCATION",
    "android.permission.POST_NOTIFICATIONS",
    "android.permission.WAKE_LOCK",
    # Health Connect: só gravar a corrida (treino, trajeto, distância, calorias)
    "android.permission.health.WRITE_EXERCISE",
    "android.permission.health.WRITE_EXERCISE_ROUTE",
    "android.permission.health.WRITE_DISTANCE",
    "android.permission.health.WRITE_ACTIVE_CALORIES_BURNED",
]

additions = "".join(
    f'    <uses-permission android:name="{p}" />\n'
    for p in permissions
    if f'android:name="{p}"' not in content
)

if "com.google.android.apps.healthdata" not in content:
    additions += (
        "    <queries>\n"
        '        <package android:name="com.google.android.apps.healthdata" />\n'
        '        <package android:name="com.jarvis.mobile" />\n'
        "    </queries>\n"
    )

content = content.replace("</manifest>", additions + "</manifest>")

# Link do app para voltar do login com Google: com.pista.corrida://login
if 'android:scheme="com.pista.corrida"' not in content:
    deep_link = """</intent-filter>

            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="com.pista.corrida" android:host="login" />
            </intent-filter>"""
    content = content.replace("</intent-filter>", deep_link, 1)

if "PermissionsRationaleActivity" not in content:
    health_activities = """
        <activity
            android:name=".PermissionsRationaleActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE" />
            </intent-filter>
        </activity>

        <activity-alias
            android:name="ViewPermissionUsageActivity"
            android:exported="true"
            android:targetActivity=".PermissionsRationaleActivity"
            android:permission="android.permission.START_VIEW_PERMISSION_USAGE">
            <intent-filter>
                <action android:name="android.intent.action.VIEW_PERMISSION_USAGE" />
                <category android:name="android.intent.category.HEALTH_PERMISSIONS" />
            </intent-filter>
        </activity-alias>
    </application>"""
    content = content.replace("</application>", health_activities, 1)

manifest.write_text(content)

# ---------- Assinatura: sempre a chave fixa (segredo PISTA_KEYSTORE) ----------
app_gradle = pathlib.Path("android/app/build.gradle")
ag = app_gradle.read_text()
if "pista-fixed-signing" not in ag:
    ag = ag.replace("android {", """android {
    // pista-fixed-signing: assina sempre com a mesma chave, para instalar por cima
    signingConfigs {
        debug {
            storeFile file(System.getProperty('user.home') + '/.android/debug.keystore')
            storePassword 'android'
            keyAlias 'androiddebugkey'
            keyPassword 'android'
        }
        // chave de envio para a Play Store (segredos PISTA_UPLOAD_KEYSTORE e PISTA_UPLOAD_PASS); só existe se foi configurada
        if (file(System.getProperty('user.home') + '/.android/upload.keystore').exists()) {
            release {
                storeFile file(System.getProperty('user.home') + '/.android/upload.keystore')
                storePassword System.getenv('PISTA_UPLOAD_PASS')
                keyAlias 'upload'
                keyPassword System.getenv('PISTA_UPLOAD_PASS')
            }
        }
    }""", 1)
    # o pacote da Play (AAB) sai assinado com a chave de envio
    ag = ag.replace("""        release {
            minifyEnabled false""", """        release {
            if (signingConfigs.findByName('release') != null) { signingConfig signingConfigs.release }
            minifyEnabled false""", 1)
    app_gradle.write_text(ag)

# ---------- Versão: cada build tem um número maior (a Play exige) ----------
ag = app_gradle.read_text()
ag = re.sub(r"versionCode\s+\d+", "versionCode Integer.parseInt(System.getenv('GITHUB_RUN_NUMBER') ?: '1')", ag, count=1)
ag = re.sub(r'versionName\s+"[^"]*"', "versionName '1.0.' + (System.getenv('GITHUB_RUN_NUMBER') ?: '0')", ag, count=1)
app_gradle.write_text(ag)

# ---------- Tela de privacidade exigida pelo Health Connect ----------
java_dir = pathlib.Path("android/app/src/main/java/com/pista/corrida")
java_dir.mkdir(parents=True, exist_ok=True)
(java_dir / "PermissionsRationaleActivity.java").write_text('''package com.pista.corrida;

import android.app.Activity;
import android.graphics.Color;
import android.os.Bundle;
import android.widget.ScrollView;
import android.widget.TextView;

public class PermissionsRationaleActivity extends Activity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        float d = getResources().getDisplayMetrics().density;
        int pad = (int) (24 * d);

        TextView text = new TextView(this);
        text.setTextColor(Color.WHITE);
        text.setTextSize(16);
        text.setLineSpacing(0, 1.3f);
        text.setPadding(pad, pad * 2, pad, pad);
        text.setText(
            "Pista e o Health Connect\\n\\n" +
            "O Pista usa o Health Connect apenas para GRAVAR as suas corridas: " +
            "o treino, o trajeto, a distância e as calorias estimadas.\\n\\n" +
            "O Pista não lê outros dados de saúde do seu celular.\\n\\n" +
            "Esses dados ficam no seu aparelho, no Health Connect, e não são " +
            "vendidos nem compartilhados com terceiros.\\n\\n" +
            "Você pode desligar a permissão a qualquer momento no próprio " +
            "Health Connect ou nos ajustes do Pista."
        );

        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(Color.parseColor("#050A1C"));
        scroll.addView(text);
        setContentView(scroll);
    }
}
''')

# ---------- JARVIS: responde a corrida em andamento e aceita comandos de voz ----------
(java_dir / "MainActivity.java").write_text('''package com.pista.corrida;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private static final String PEDIDO = "com.pista.corrida.JARVIS_STATUS";
    private static final String COMANDO = "com.pista.corrida.JARVIS_COMANDO";
    private static final String RESPOSTA = "com.jarvis.mobile.PISTA_STATUS";

    // Distância, tempo, ritmo e o último quilômetro fechado (o JARVIS avisa cada km)
    private static final String JS =
        "(function(){try{if(typeof S==='undefined')return null;var t=el(),n=S.splits.length;" +
        "return {estado:S.st,metros:S.dist,segundos:t,ritmoAtual:curPace()," +
        "ritmoMedio:S.dist>=50?t/(S.dist/1000):null,km:n,kmTempo:n?S.splits[n-1]:0," +
        "ultimoKm:n?S.splits[n-1]-(n>1?S.splits[n-2]:0):0," +
        "voz:!!(document.getElementById('voz')||{}).checked};}catch(e){return null;}})()";

    // Comandos de voz. Pausar não desliga o GPS, para a corrida poder continuar com o celular no bolso.
    private static final String JS_COMANDO =
        "(function(a){try{if(typeof S==='undefined')return null;var r='ok';" +
        "if(a==='iniciar'){if(S.st==='idle'){start();r='iniciando'}else r='ja'}" +
        "else if(a==='pausar'){if(S.st==='running'){S.act+=Date.now()-S.last;S.st='paused';S.auto=false;saveActiveSession();ui()}else r='ja'}" +
        "else if(a==='continuar'){if(S.st==='paused'){S.last=Date.now();S.gap=true;S.st='running';S.auto=false;S.moveT=Date.now();if(S.wid==null)gpsStart();saveActiveSession();ui()}else r='ja'}" +
        "else if(a==='salvar'){if(S.st==='idle')r='nada';else if(S.dist<100)r='curta';else{if(S.st==='running'){S.act+=Date.now()-S.last;S.st='paused'}" +
        "var f=document.getElementById('fin');if(f)f.hidden=true;saveRun();r='salva'}}" +
        "else r='desconhecido';" +
        "return {resultado:r,estado:S.st,metros:S.dist,segundos:el()};}catch(e){return {resultado:'erro'};}})";

    private final BroadcastReceiver jarvis = new BroadcastReceiver() {
        @Override
        public void onReceive(Context ctx, Intent intent) {
            if (getBridge() == null || intent == null) return;
            final WebView web = getBridge().getWebView();
            if (web == null) return;
            final String id = intent.getStringExtra("id");
            String js = JS;
            if (COMANDO.equals(intent.getAction())) {
                String acao = intent.getStringExtra("acao");
                // Só os 4 comandos conhecidos (nada de texto vindo de fora dentro do JavaScript)
                if (!"iniciar".equals(acao) && !"pausar".equals(acao) && !"continuar".equals(acao) && !"salvar".equals(acao)) return;
                js = JS_COMANDO + "('" + acao + "')";
            }
            final String codigo = js;
            web.post(() -> web.evaluateJavascript(codigo, valor -> {
                Intent resposta = new Intent(RESPOSTA);
                resposta.setPackage("com.jarvis.mobile");
                resposta.putExtra("dados", valor);
                if (id != null) resposta.putExtra("id", id);
                sendBroadcast(resposta);
            }));
        }
    };

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        IntentFilter filtro = new IntentFilter(PEDIDO);
        filtro.addAction(COMANDO);
        ContextCompat.registerReceiver(this, jarvis, filtro, ContextCompat.RECEIVER_EXPORTED);
    }

    @Override
    public void onDestroy() {
        try { unregisterReceiver(jarvis); } catch (Exception e) { }
        super.onDestroy();
    }
}
''')

# ---------- Android mínimo 8.0 (exigência do Health Connect) ----------
variables = pathlib.Path("android/variables.gradle")
v = variables.read_text()
v = re.sub(r"minSdkVersion\s*=\s*\d+", "minSdkVersion = 26", v)
variables.write_text(v)

# ---------- Plugin de saúde: compatível com o Android Gradle do Capacitor 8 ----------
plugin_dir = pathlib.Path("node_modules/@flomentumsolutions/capacitor-health-extended/android")
plugin_gradle = plugin_dir / "build.gradle"
if plugin_gradle.exists():
    g = plugin_gradle.read_text()
    g = re.sub(r"\n\s*classpath 'com\.android\.tools\.build:gradle:[^']+'", "", g)
    if "apply plugin: 'kotlin-android'" not in g:
        g = g.replace(
            "apply plugin: 'com.android.library'",
            "apply plugin: 'com.android.library'\napply plugin: 'kotlin-android'",
            1,
        )
    plugin_gradle.write_text(g)

# ---------- Plugin de saúde: corrige nome errado da permissão de rota ----------
plugin_kt = plugin_dir / "src/main/java/com/flomentumsolutions/capacitor-health-extended/HealthPlugin.kt"
if plugin_kt.exists():
    k = plugin_kt.read_text()
    k = k.replace("HealthPermission.PERMISSION_READ_EXERCISE_ROUTE,", "HealthPermission.PERMISSION_READ_EXERCISE_ROUTES,")
    k = k.replace('"android.permission.health.READ_EXERCISE_ROUTE"', '"android.permission.health.READ_EXERCISE_ROUTES"')
    # trajeto e batimentos: o plugin converte cada ponto para JSObject e quebra (ClassCastException); usa JSONObject
    k = k.replace("?.toList<JSObject>()", "?.toList<org.json.JSONObject>()")
    plugin_kt.write_text(k)

# ---------- Recursos (textos e ícone da notificação de gravação) ----------
res = pathlib.Path("android/app/src/main/res")
shutil.copytree("android-overrides/res/values", res / "values", dirs_exist_ok=True)

icon = None
for candidate in [
    pathlib.Path("android-overrides/res/drawable/ic_tracking.xml"),
    pathlib.Path("android-overrides/res/android-overrides/res/drawable/drawable/ic_tracking.xml"),
]:
    if candidate.exists():
        icon = candidate
        break
if icon:
    (res / "drawable").mkdir(parents=True, exist_ok=True)
    shutil.copy(icon, res / "drawable" / "ic_tracking.xml")

print("Manifesto, Health Connect e recursos ajustados")
