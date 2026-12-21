package nl.budgetkoning.app;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
public class MainActivity extends Activity {
 public void onCreate(Bundle state){
  super.onCreate(state);
  WebView w=new WebView(this);
  setContentView(w);
  w.setOnApplyWindowInsetsListener((v,i)->{
   v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
   return i;
  });
  w.getSettings().setAllowFileAccess(false);
  w.getSettings().setAllowContentAccess(false);
  w.getSettings().setDomStorageEnabled(true);
  w.getSettings().setJavaScriptEnabled(true);
  w.setWebChromeClient(new WebChromeClient());
  w.setWebViewClient(new WebViewClient(){
   public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req){
    Uri uri=req.getUrl();
    try{
     if(!"https".equals(uri.getScheme())||!"appassets.androidplatform.net".equals(uri.getHost()))throw new Exception();
     String path=uri.getPath();
     if("/api/prices".equals(path)){
      String q=uri.getQueryParameter("q").trim().toLowerCase(java.util.Locale.ROOT).replaceAll("[^a-z0-9]+","-");
      if(!q.matches("[a-z0-9-]{2,80}"))throw new Exception();
      java.net.HttpURLConnection c=(java.net.HttpURLConnection)new java.net.URL("https://boodschappenvergelijk.nl/vergelijk/"+q+"/").openConnection();
      c.setInstanceFollowRedirects(false);
      c.setConnectTimeout(6000);c.setReadTimeout(7000);
      if(c.getResponseCode()!=200)throw new Exception();
      return new WebResourceResponse("text/plain","UTF-8",c.getInputStream());
     }
     String file="/".equals(path)?"index.html":path.substring(1);
     if(!java.util.Arrays.asList("index.html","styles.css","app.js","manifest.json").contains(file))throw new Exception();
     String mime=file.endsWith(".js")?"application/javascript":file.endsWith(".css")?"text/css":file.endsWith(".json")?"application/json":"text/html";
     return new WebResourceResponse(mime,"UTF-8",getAssets().open(file));
    }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",null,new java.io.ByteArrayInputStream(new byte[0]));}
   }
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
    Uri u=r.getUrl();
    if(!"https".equals(u.getScheme()))return true;
    if(Uri.parse(Config.URL).getAuthority().equals(u.getAuthority()))return false;
    if("boodschappenvergelijk.nl".equals(u.getHost()))
     try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(android.content.ActivityNotFoundException ignored){}
    return true;
   }
  });
  w.loadUrl(Config.URL);
 }
}
