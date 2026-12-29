package nl.budgetkoning.app;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
import androidx.webkit.WebViewAssetLoader;
import java.net.*;
import java.io.*;
import java.util.regex.Pattern;
public class MainActivity extends Activity {
 private WebView web;
 private WebResourceResponse error(){return new WebResourceResponse("text/plain","UTF-8",503,"Unavailable",java.util.Collections.emptyMap(),new ByteArrayInputStream("Geen actuele gegevens beschikbaar".getBytes(java.nio.charset.StandardCharsets.UTF_8)));}
 private WebResourceResponse fetch(String url,String mime) {
  HttpURLConnection c=null;
  try {
   c=(HttpURLConnection)new URL(url).openConnection();c.setInstanceFollowRedirects(false);c.setConnectTimeout(6000);c.setReadTimeout(6000);
   c.setRequestProperty("User-Agent","Budgetkoning/1.0");
   if(c.getResponseCode()!=200)return error();
   String type=c.getContentType();if(type==null||!type.toLowerCase(java.util.Locale.ROOT).startsWith(mime))return error();
   ByteArrayOutputStream data=new ByteArrayOutputStream();
   try(InputStream in=c.getInputStream()){byte[] b=new byte[8192];int n;while((n=in.read(b))!=-1){if(data.size()+n>2500000)return error();data.write(b,0,n);}}
   return new WebResourceResponse(mime,"UTF-8",new ByteArrayInputStream(data.toByteArray()));
  }catch(Exception e){return error();}finally{if(c!=null)c.disconnect();}
 }
 @Override public void onCreate(Bundle state){
  super.onCreate(state);web=new WebView(this);setContentView(web);
  if(android.os.Build.VERSION.SDK_INT>=35){web.setOnApplyWindowInsetsListener((v,i)->{android.graphics.Insets bars=i.getInsets(android.view.WindowInsets.Type.systemBars());v.setPadding(bars.left,bars.top,bars.right,bars.bottom);return i;});}
  WebSettings settings=web.getSettings();settings.setJavaScriptEnabled(true);settings.setDomStorageEnabled(true);settings.setAllowFileAccess(false);settings.setAllowContentAccess(false);settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
  WebViewAssetLoader loader=new WebViewAssetLoader.Builder().addPathHandler("/assets/",new WebViewAssetLoader.AssetsPathHandler(this)).build();
  web.setWebViewClient(new WebViewClient(){
   @Override public WebResourceResponse shouldInterceptRequest(WebView view,WebResourceRequest request){
    Uri u=request.getUrl();if(!"https".equals(u.getScheme())||!"appassets.androidplatform.net".equals(u.getHost()))return error();
    String p=u.getPath();if("/api/prices".equals(p)){String q=u.getQueryParameter("q");if(q==null||!Pattern.matches("[a-z0-9-]{2,100}",q))return error();return fetch("https://boodschappenvergelijk.nl/vergelijk/"+q+"/","text/html");}
    if("/api/barcode".equals(p)){String code=u.getQueryParameter("code");if(code==null||!code.matches("[0-9]{8,14}"))return error();return fetch("https://world.openfoodfacts.org/api/v2/product/"+code+".json","application/json");}
    if(p!=null&&p.startsWith("/api/"))return error();
    if("/".equals(p))p="/index.html";
    if(p!=null&&p.matches("/(index\\.html|app\\.js|styles\\.css|manifest\\.json|sw\\.js)"))return loader.shouldInterceptRequest(Uri.parse("https://appassets.androidplatform.net/assets"+p));
    return error();
   }
   @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){Uri u=r.getUrl();if("https".equals(u.getScheme())&&!"appassets.androidplatform.net".equals(u.getHost())&&r.isForMainFrame()){try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(Exception ignored){}}return true;}
  });web.loadUrl("https://appassets.androidplatform.net/index.html");
 }
 @Override protected void onDestroy(){web.destroy();super.onDestroy();}
}
