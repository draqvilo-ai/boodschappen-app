package nl.budgetkoning.app;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.*;
import android.content.Intent;
import android.net.Uri;
public class MainActivity extends Activity {
 private PermissionRequest pendingCamera;
 private WebView browser;
 public void onRequestPermissionsResult(int code,String[] perms,int[] results){
  super.onRequestPermissionsResult(code,perms,results);
  if(code==41&&pendingCamera!=null){
   if(results.length>0&&results[0]==0)pendingCamera.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
   else pendingCamera.deny();
   pendingCamera=null;
  }
 }
 protected void onPause(){
  if(browser!=null)browser.evaluateJavascript("if(typeof stopCamera==='function')stopCamera()",null);
  super.onPause();
 }
 private byte[] fetch(String address,int max,boolean image)throws Exception{
  java.net.URL u=new java.net.URL(address);
  String host=u.getHost().toLowerCase(java.util.Locale.ROOT);
  if(!"https".equals(u.getProtocol())||u.getUserInfo()!=null||u.getPort()!=-1||address.contains("\\"))throw new Exception();
  boolean allowed=false;
  for(String domain:new String[]{"ah.nl","jumbo.com","plus.nl","aldi.nl","lidl.nl","ahold.com","jumbo.com","lidlcdn.com","aldi-sued.de","boodschappenvergelijk.nl"})
   if(host.equals(domain)||host.endsWith("."+domain))allowed=true;
  if(!allowed)throw new Exception();
  java.net.HttpURLConnection c=(java.net.HttpURLConnection)u.openConnection();
  c.setInstanceFollowRedirects(false);c.setConnectTimeout(5000);c.setReadTimeout(7000);
  try{
   if(c.getResponseCode()!=200||c.getContentLength()>max)throw new Exception();
   String mime=c.getContentType();
   if(mime==null||!(image?mime.matches("image/(jpeg|png|webp).*"):mime.startsWith("text/html")))throw new Exception();
   try(java.io.InputStream in=c.getInputStream()){
    java.io.ByteArrayOutputStream buf=new java.io.ByteArrayOutputStream();
    byte[] b=new byte[8192];int n;
    while((n=in.read(b))!=-1){if(buf.size()+n>max)throw new Exception();buf.write(b,0,n);}
    return buf.toByteArray();
   }
  }finally{c.disconnect();}
 }
 private ValueCallback<Uri[]> callback;
 protected void onActivityResult(int request,int result,Intent data){
  super.onActivityResult(request,result,data);
  if(request==30&&callback!=null){
   Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
   callback.onReceiveValue(uri!=null&&"content".equals(uri.getScheme())?new Uri[]{uri}:null);callback=null;
  }
 }
 public void onCreate(Bundle state){
  super.onCreate(state);
  WebView w=new WebView(this);
  browser=w;setContentView(w);
  w.setOnApplyWindowInsetsListener((v,i)->{
   v.setPadding(i.getSystemWindowInsetLeft(),i.getSystemWindowInsetTop(),i.getSystemWindowInsetRight(),i.getSystemWindowInsetBottom());
   return i;
  });
  w.getSettings().setAllowFileAccess(false);
  w.getSettings().setAllowContentAccess(false);
  w.getSettings().setDomStorageEnabled(true);
  w.getSettings().setJavaScriptEnabled(true);
  w.setWebChromeClient(new WebChromeClient(){
   public void onPermissionRequest(PermissionRequest r){
    if(!"https://appassets.androidplatform.net".equals(r.getOrigin().toString().replaceAll("/$",""))||!java.util.Arrays.asList(r.getResources()).contains(PermissionRequest.RESOURCE_VIDEO_CAPTURE)||pendingCamera!=null){r.deny();return;}
    if(checkSelfPermission(android.Manifest.permission.CAMERA)==0)r.grant(new String[]{PermissionRequest.RESOURCE_VIDEO_CAPTURE});
    else{pendingCamera=r;requestPermissions(new String[]{android.Manifest.permission.CAMERA},41);}
   }
   public void onPermissionRequestCanceled(PermissionRequest r){if(r==pendingCamera)pendingCamera=null;}
   public boolean onShowFileChooser(WebView view,ValueCallback<Uri[]> cb,FileChooserParams params){
    if(callback!=null)callback.onReceiveValue(null);
    callback=cb;
    try{startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).setType("image/*").addCategory(Intent.CATEGORY_OPENABLE),30);}
    catch(Exception e){cb.onReceiveValue(null);callback=null;}
    return true;
   }
  });
  w.setWebViewClient(new WebViewClient(){
   public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req){
    Uri uri=req.getUrl();
    try{
     if(!"https".equals(uri.getScheme()))throw new Exception();
     boolean image="images.openfoodfacts.org".equals(uri.getAuthority())&&uri.getPath().startsWith("/images/products/");
     boolean local="appassets.androidplatform.net".equals(uri.getAuthority());
     if(image||(local&&"/api/barcode".equals(uri.getPath()))){
      String code=uri.getQueryParameter("code");
      if(!image&&(code==null||!code.matches("[0-9]{8}|[0-9]{12,14}")))throw new Exception();
      java.net.URL endpoint=new java.net.URL(image?uri.toString():"https://world.openfoodfacts.org/api/v2/product/"+code+".json?fields=product_name_nl,product_name,brands,quantity,image_front_small_url");
      java.net.HttpURLConnection c=(java.net.HttpURLConnection)endpoint.openConnection();
      c.setInstanceFollowRedirects(false);c.setConnectTimeout(6000);c.setReadTimeout(7000);
      c.setRequestProperty("User-Agent","Budgetkoning/4.0 (https://github.com/draqvilo-ai/boodschappen-app)");
      if(c.getResponseCode()!=200||c.getContentLength()>2000000)throw new Exception();
      if(image&&!c.getContentType().startsWith("image/"))throw new Exception();
      return new WebResourceResponse(image?c.getContentType():"application/json",image?null:"UTF-8",c.getInputStream());
     }
     if(!local)throw new Exception();
     String path=uri.getPath();
     if("/api/catalog".equals(path))return new WebResourceResponse("text/plain","UTF-8",new java.io.ByteArrayInputStream(fetch("https://boodschappenvergelijk.nl/vergelijk/",2500000,false)));
     if("/api/picture".equals(path)){
      String html=new String(fetch(uri.getQueryParameter("url"),3500000,false),"UTF-8");
      java.util.regex.Matcher metas=java.util.regex.Pattern.compile("<meta\\b[^>]{1,2048}>",2).matcher(html);
      while(metas.find()){
       String tag=metas.group();
       if(!tag.contains("og:image\"")&&!tag.contains("og:image'"))continue;
       java.util.regex.Matcher src=java.util.regex.Pattern.compile("content=[\"'](https://[^\"']+)[\"']",2).matcher(tag);
       if(src.find()){
        byte[] bytes=fetch(src.group(1).replace("&amp;","&"),2500000,true);
        return new WebResourceResponse("image/"+(bytes[0]==(byte)137?"png":bytes[0]==82?"webp":"jpeg"),null,new java.io.ByteArrayInputStream(bytes));
       }
      }
      throw new Exception();
     }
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
     if(!java.util.Arrays.asList("scanner.js","index.html","styles.css","app.js","manifest.json").contains(file))throw new Exception();
     String mime=file.endsWith(".js")?"application/javascript":file.endsWith(".css")?"text/css":file.endsWith(".json")?"application/json":"text/html";
     return new WebResourceResponse(mime,"UTF-8",getAssets().open(file));
    }catch(Exception e){return new WebResourceResponse("text/plain","UTF-8",404,"Unavailable",null,new java.io.ByteArrayInputStream(new byte[0]));}
   }
   public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){
    Uri u=r.getUrl();
    if(!"https".equals(u.getScheme()))return true;
    if(Uri.parse(Config.URL).getAuthority().equals(u.getAuthority()))return false;
    if(java.util.Arrays.asList("boodschappenvergelijk.nl","world.openfoodfacts.org","www.lidl.nl","www.ah.nl","www.jumbo.com","www.aldi.nl","www.plus.nl").contains(u.getHost()))
     try{startActivity(new Intent(Intent.ACTION_VIEW,u));}catch(android.content.ActivityNotFoundException ignored){}
    return true;
   }
  });
  w.loadUrl(Config.URL);
 }
}
