"""Create the README outline deterministically from the original alpha channel."""
from pathlib import Path
from PIL import Image, ImageFilter
root=Path(__file__).resolve().parent.parent
source=Image.open(root/'docs/logo.png').convert('RGBA')
alpha=source.getchannel('A')
# 9 source pixels correspond to 1.5 pixels at the README display width of 360.
radius=max(1,round(source.width/360*1.5))
outline=alpha.filter(ImageFilter.MaxFilter(2*radius+1))
layer=Image.new('RGBA',source.size,(248,250,252,0));layer.putalpha(outline)
result=Image.alpha_composite(layer,source)
result.save(root/'docs/logo-readme.png',optimize=True)
print(f'Created {result.width}x{result.height} README logo; outline radius {radius}px')
