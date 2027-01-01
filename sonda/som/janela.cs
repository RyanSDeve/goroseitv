// Prova: janela fora da área visível, sem roubar o foco, que toca um tom. Uso: janela <título> <hz> <segundos>
using System; using System.Drawing; using System.IO; using System.Media; using System.Windows.Forms;
class Janela : Form {
  protected override bool ShowWithoutActivation { get { return true; } }
  [STAThread] static void Main(string[] a) {
    int f = int.Parse(a[1]), r = 48000; var m = new MemoryStream(); var w = new BinaryWriter(m); w.Write(0x46464952); w.Write(36 + r * 2); w.Write(0x45564157); w.Write(0x20746D66); w.Write(16); w.Write((short)1); w.Write((short)1); w.Write(r); w.Write(r * 2); w.Write((short)2); w.Write((short)16); w.Write(0x61746164); w.Write(r * 2); for (int i = 0; i < r; i++) w.Write((short)(150 * Math.Sin(2 * Math.PI * f * i / r))); m.Position = 0; new SoundPlayer(m).PlayLooping();
    var j = new Janela { Text = a[0], StartPosition = FormStartPosition.Manual, Location = new Point(-3000, -3000), Size = new Size(640, 360), BackColor = Color.Teal };
    var fim = new Timer { Interval = int.Parse(a[2]) * 1000 }; fim.Tick += delegate { Application.Exit(); }; fim.Start(); Application.Run(j); }
}
