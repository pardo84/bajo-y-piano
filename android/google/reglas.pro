# De la app no se quita ni se cambia nada: la página, los avisos y el widget la llaman por su nombre.
-keep class app.bajoypiano.** { *; }
# La página solo puede usar los métodos con esta marca, así que las marcas tienen que quedarse.
-keepattributes *Annotation*,Signature,InnerClasses,EnclosingMethod,Exceptions,SourceFile,LineNumberTable
# De las bibliotecas solo se quita lo que no se usa.
-dontobfuscate
-dontoptimize
