"""Compose the native camera renders into a review clip with a final length chart."""
from functools import lru_cache
from pathlib import Path
from subprocess import PIPE, Popen
import sys

from PIL import Image, ImageDraw, ImageFont

HERE=Path(__file__).resolve().parent
FRAMES=Path(sys.argv[1])
OUT=HERE/'fra-langform-til-parkas.mp4'
BG='#f0eee9'
INK='#010b0a'
@lru_cache
def font(size, weight='Medium'):
    return ImageFont.truetype(str(Path.home()/'Library/Fonts'/f'GoogleSansFlex120PT-{weight}.ttf'),size)
def label(draw,pos,msg,size,bold=False):
    draw.text(pos,msg,fill=INK,font=font(size,'ExtraBold' if bold else 'Medium'))
def stage(index):
    if index<3: return 'Langform','Plagget henger i full lengde.'
    if index<20: return 'Fronten åpnes','De lange glidelåsene åpnes.'
    if index<53: return 'Nederdelen løftes','Den opprinnelige nederkanten\nføres opp på innsiden.'
    if index<72: return 'Snoren strammes','Den innvendige kanten samles.'
    if index<89: return 'Fronten lukkes','Glidelåsene lukkes igjen.'
    return 'Standard parkas','Nederdelen ligger brettet inn.'
def plate(index,im):
    frame=Image.new('RGB',(1040,720),BG)
    d=ImageDraw.Draw(frame)
    title,body=stage(index)
    label(d,(38,192),'Utekos TechDown™',23)
    label(d,(38,243),title,46,True)
    d.multiline_text((40,325),body,font=font(26),spacing=8,fill=INK)
    d.line((40,444,427,444),fill='#aaa9a2',width=2)
    d.line((40,444,40+round(387*index/90),444),fill='#b44701',width=4)
    frame.paste(im,(496,15),im)
    return frame
def chart():
    frame=Image.new('RGB',(1040,720),BG)
    d=ImageDraw.Draw(frame)
    label(d,(34,18),'Lengdene sett fra samme vinkel',34,True)
    for i,(name,title) in enumerate([('langform','Langform'),('parkas','Standard parkas'),('kortere-parkas','Kortere parkas')]):
        x=20+i*339
        label(d,(x+12,83),title,24)
        im=Image.open(HERE/f'{name}.png').convert('RGBA')
        im.thumbnail((330,570),Image.Resampling.LANCZOS)
        frame.paste(im,(x+(330-im.width)//2,141),im)
    return frame

paths=[FRAMES/f'{i:03}.png' for i in range(91)]
assert all(p.is_file() for p in paths)
args=['ffmpeg','-nostdin','-loglevel','error','-y','-f','rawvideo','-pix_fmt','rgb24','-s','1040x720','-r','8','-i','-','-vf','fps=24,scale=out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-crf','17','-preset','fast','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-movflags','+faststart',str(OUT)]
with Popen(args,stdin=PIPE) as encoder:
    for i,p in enumerate(paths):
        with Image.open(p) as im:
            rgb=plate(i,im.convert('RGBA')).tobytes()
        for _ in range(7 if i in (0,90) else 1):
            encoder.stdin.write(rgb)
    rgb=chart().tobytes()
    for _ in range(24):
        encoder.stdin.write(rgb)
    encoder.stdin.close()
    if encoder.wait():
        raise RuntimeError('Video encoding failed')
