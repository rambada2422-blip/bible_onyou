"""Articulate the EX08 painted carrier. Coordinates are pixels in his atlas crop."""
import math

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter
from scipy.interpolate import PchipInterpolator
from scipy.spatial import ConvexHull

from rig import FIGURES
from scene import footfall

V = np.array
ROOT = V([158., 502.])
# A little space around the paint lets the cloth swing out in front of the knees.
ORIGIN = V([-100., -20.])
CANVAS = (560, 550)
SHOULDER = V([156., 140.])
ELBOW = V([166., 187.])
GRIP = V([214., 111.])
HIP = V([157., 220.])
HEM = 407


def ease(a, b, t):
    u = min(1., max(0., (t-a)/(b-a)))
    return u*u*(3-2*u)


def rotate(degrees):
    a = math.radians(degrees)
    return V([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])


def region(image, points):
    mask = Image.new('L', image.size)
    ImageDraw.Draw(mask).polygon(points, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(.48))
    part = image.copy()
    part.putalpha(ImageChops.multiply(image.getchannel('A'), mask))
    return part


def overlay(canvas, part, src, dst, matrix):
    inverse = np.linalg.inv(matrix)
    offset = src + inverse @ (ORIGIN-dst)
    affine = np.column_stack([inverse, offset]).flatten()
    layer = part.transform(CANVAS, Image.Transform.AFFINE, affine, Image.Resampling.BICUBIC)
    canvas.alpha_composite(layer.convert('RGBA'))


# A small inverse mesh keeps the painted hem joined to the planted knees.
def deform(canvas, paint, inverse):
    xs = np.r_[np.arange(0, CANVAS[0], 16), CANVAS[0]]
    ys = np.r_[np.arange(0, CANVAS[1], 12), CANVAS[1]]
    x, y = np.meshgrid(xs+ORIGIN[0], ys+ORIGIN[1])
    u, v = inverse(x, y)
    uv = np.stack((u, v), axis=-1)
    quads = np.concatenate((uv[:-1, :-1], uv[1:, :-1], uv[1:, 1:], uv[:-1, 1:]), axis=2)
    boxes = [(a,c,b,d) for c,d in zip(ys,ys[1:]) for a,b in zip(xs,xs[1:])]
    out = paint.transform(CANVAS, Image.Transform.MESH, list(zip(boxes, quads.reshape(-1,8).tolist())),
                          Image.Resampling.BILINEAR)
    canvas.alpha_composite(out.convert('RGBA'))


def arm_segment(canvas, paint, a, b, start, end):
    old, new = b-a, end-start
    turn = math.atan2(new[1],new[0])-math.atan2(old[1],old[0])
    overlay(canvas, paint, a, start, rotate(math.degrees(turn))*np.linalg.norm(new)/np.linalg.norm(old))


class Carrier:
    def __init__(self, atlas):
        img = Image.open(atlas).convert('RGBA').crop((238,2,550,510))
        sack_outline = [(0,116),(100,104),(154,83),(168,76),(186,78),(188,89),
                        (204,95),(217,100),(211,111),(180,102),(162,102),(150,121),
                        (134,157),(125,201),(119,225),(109,247),(83,258),(0,251)]
        sack = region(img, sack_outline)
        self.sack = sack.convert('RGBa')
        # A hull is sufficient for finding the bottom at every inclination.
        pixels = np.column_stack(np.where(np.asarray(sack.getchannel('A'))>120))[:, ::-1]
        self.sack_points = pixels[ConvexHull(pixels).vertices]
        upper = region(img, [(147,139),(156,133),(183,133),(193,149),(187,166),
                             (181,185),(175,199),(165,202),(151,188),(144,161)])
        fore = region(img, [(159,186),(174,160),(189,142),(202,126),(202,108),
                            (213,93),(222,98),(230,107),(232,120),(223,135),
                            (215,143),(207,161),(190,182),(178,195),(168,200),(160,196)])
        self.upper, self.fore = upper.convert('RGBa'), fore.convert('RGBa')
        # Expose linen under the bent arm and shoulder strap as the carrier lets go.
        # Sample clean folds from his own robe to preserve weave and lighting.
        bare = region(img, [(148,78),(158,60),(160,0),(250,0),(245,94),(216,98),
                            (230,138),(231,174),(239,192),(277,284),(282,314),
                            (263,327),(250,300),(216,248),(209,249),(239,398),
                            (227,412),(131,424),(54,403),(89,273),(103,227),
                            (122,188),(126,143)])
        linen = img.crop((127,258,201,354)).resize((105,123), Image.Resampling.BICUBIC)
        patch = Image.new('RGBA', img.size)
        patch.paste(linen, (123,86))
        mask = region(patch, [(161,87),(183,85),(205,97),(219,111),(224,170),
                              (211,206),(177,211),(124,206),(132,153),(141,110)])
        bare.alpha_composite(mask)
        # Retain the original short sleeve above the turning arm.
        sleeve = region(img, [(159,105),(174,100),(187,109),(193,134),(188,147),
                              (177,144),(165,142),(154,147),(146,153),(144,143)])
        self.body, self.sleeve = bare.convert('RGBa'), sleeve.convert('RGBa')
        self.legs = []
        for leg in FIGURES['adult'].legs:
            coords = [(2*(x-119), 2*(y-1)) for x,y in leg.mask]
            self.legs.append(region(img, coords).convert('RGBa'))
        # The left hand on the sling draws it off the shoulder, then pays out
        # its weight. During the final hold the released hand comes up alone.
        self.swing = PchipInterpolator([2.0,2.42,2.88,3.25,3.72,4.04],
                                       [0,5,-9,-16,-15,-12])
        self.reach = PchipInterpolator([2.0,2.42,2.88,3.25,3.72,4.04],
                                       [[214,111],[235,106],[265,153],[283,210],[284,287],[282,350]],axis=0)

    def paint(self, actor, time, walk_time):
        phase = 2*math.pi*(walk_time/actor.period+actor.phase)
        walk = 1-ease(1.85,2.23,time)
        crouch = ease(2.47,4.03,time)*(1-ease(4.25,5.31,time))
        lean = 43*crouch + 5*ease(2.04,2.43,time)*(1-ease(2.43,3.36,time))
        breath = math.sin((time-5.15)*3)*ease(5.15,5.6,time)
        hip_delta = V([-11*crouch, 81*crouch + 3*math.cos(2*phase)*walk + breath])
        upper_rot = rotate(lean)
        def upper_point(p):
            return HIP+hip_delta + upper_rot @ (p-HIP)

        canvas = Image.new('RGBA', CANVAS)
        fig = FIGURES['adult']
        scale = actor.size(walk_time)/500
        for leg, paint in zip(fig.legs,self.legs):
            fx,fy,lift,_ = footfall(actor,fig,leg,walk_time)
            x,y = actor.ground(walk_time)
            end = ROOT+V([(fx-x)/scale,(fy-y)/scale])
            joints = 2*(V(leg.joints)-V([119,1]))
            dx,dy = end-joints[-1]
            # The rear sandal and leading sandal stay loaded while knees fold.
            shift_x = [dx*.32+20*crouch,dx*.56+33*crouch+12*lift,dx,dx]
            shift_y = [hip_delta[1]*.44,hip_delta[1]*.24+dy*.35,dy,dy]
            heights = joints[:,1]+shift_y
            def leg_inverse(xx,yy):
                return xx-np.interp(yy,heights,shift_x), yy-np.interp(yy,heights,shift_y)
            deform(canvas,paint,leg_inverse)

        def body_inverse(x,y):
            f = np.clip((HEM+25*crouch-y)/(HEM-220-36*crouch),0,1)
            f = f*f*(3-2*f)
            angle = np.deg2rad(lean*f)
            px = x-HIP[0]-(hip_delta[0]*f+21*crouch*(1-f))
            py = y-HIP[1]-(hip_delta[1]*f+24*crouch*(1-f))
            return (HIP[0]+np.cos(angle)*px+np.sin(angle)*py,
                    HIP[1]-np.sin(angle)*px+np.cos(angle)*py)
        deform(canvas,self.body,body_inverse)

        clock = np.clip(time,2.0,4.04)
        turn = float(self.swing(clock))
        turn += 1.9*math.sin(phase-.6)*walk
        grip = self.reach(clock)+V([0.,hip_delta[1]*walk])
        settle = ease(4.04,4.30,time)
        gather = ease(2.32,3.46,time)
        # The sling bunches in the hand. Its free end falls inward on release,
        # but the painted rim and the heavy lower part retain their shape.
        source_y = np.array([0,78,110,149,190,252,508])
        folded_y = source_y + np.array([0,18,15,4,0,0,0])*gather + np.array([0,60,39,8,0,0,0])*settle
        width = 1 - np.array([0,.49,.59,.38,.12,0,0])*gather
        shift = np.array([0,-9,-8,-3,0,0,0])*settle
        def folded(p):
            x,y = p[...,0],p[...,1]
            return np.stack([70+(x-70)*np.interp(y,source_y,width)+np.interp(y,source_y,shift),
                             np.interp(y,source_y,folded_y)],axis=-1)
        knot = folded(GRIP)
        tilt = rotate(turn+12*settle)
        bottom = np.max((folded(self.sack_points)-knot) @ tilt[1])
        anchor = ease(3.48,4.04,time)
        grip[1] = (1-anchor)*grip[1]+anchor*(501-bottom)
        # Pin the base through the small release rotation and the slackening tie.
        rest = V([84.,241.])
        if settle:
            contact_knot = V([70+(GRIP[0]-70)*np.interp(GRIP[1],source_y,width),126.])
            grip[0] += ((rotate(-12) @ (rest-contact_knot)) - (tilt @ (rest-knot)))[0]
        def sack_inverse(xx,yy):
            dx,dy = xx-grip[0],yy-grip[1]
            fx = knot[0]+tilt[0,0]*dx+tilt[1,0]*dy
            fy = knot[1]+tilt[0,1]*dx+tilt[1,1]*dy
            y = np.interp(fy,folded_y,source_y,left=-1,right=509)
            x = 70+(fx-70-np.interp(y,source_y,shift))/np.interp(y,source_y,width)
            return x,y
        deform(canvas,self.sack,sack_inverse)

        release = ease(4.26,5.28,time)
        # Let go at touchdown; the hand rises as the empty strap collapses.
        hand = (1-release)*(grip-V([0.,settle*38]))+release*upper_point(V([218.,286.]))
        shoulder = upper_point(SHOULDER)
        delta = hand-shoulder
        distance = max(1,np.linalg.norm(delta))
        direction = delta/distance
        # Two-link arm with the elbow on the underside of the sling handle.
        a,b = np.linalg.norm(ELBOW-SHOULDER), np.linalg.norm(GRIP-ELBOW)
        d = min(distance,a+b-.01)
        along = (a*a-b*b+d*d)/(2*d)
        height = math.sqrt(max(0,a*a-along*along))
        elbow = shoulder+along*direction+height*V([-direction[1],direction[0]])
        arm_segment(canvas,self.upper,SHOULDER,ELBOW,shoulder,elbow)
        arm_segment(canvas,self.fore,ELBOW,GRIP,elbow,hand)
        overlay(canvas,self.sleeve,HIP,HIP+hip_delta,upper_rot)
        return canvas
