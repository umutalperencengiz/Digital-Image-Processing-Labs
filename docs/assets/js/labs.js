/* ============================================================================
   Content for the DIP lab archive: operation schemas, six modules,
   a formula sheet and the plate gallery.
   ========================================================================== */
(function () {
  "use strict";

  var OPS = [
    {
      id: "otsu",
      label: "Otsu threshold",
      group: "threshold",
      desc: "Pick the cut that maximises between-class variance — the classic automatic threshold.",
      mask: true,
    },
    {
      id: "threshold",
      label: "Manual threshold",
      group: "threshold",
      desc: "A fixed cut at τ. Every pixel brighter than τ becomes ink.",
      params: [{ key: "t", label: "τ", type: "range", min: 0, max: 255, step: 1, value: 128, auto: "otsu" }],
      mask: true,
    },
    {
      id: "adaptive",
      label: "Adaptive threshold",
      group: "threshold",
      desc: "Compare each pixel with the mean of its neighbourhood. Lighting ramps stop mattering.",
      params: [
        { key: "window", label: "Window", type: "range", min: 3, max: 101, step: 2, value: 51 },
        { key: "offset", label: "Offset C", type: "range", min: -20, max: 40, step: 1, value: 10 },
      ],
      mask: true,
    },
    {
      id: "kittler",
      label: "Kittler threshold",
      group: "threshold",
      desc: "Minimum-error threshold from the archive's clusterKittler.m — reproduced as written.",
      mask: true,
    },
    {
      id: "yen",
      label: "Yen threshold",
      group: "threshold",
      desc: "Entropy-maximising threshold from entropyYen.m.",
      mask: true,
    },
    {
      id: "band",
      label: "Band-pass",
      group: "threshold",
      desc: "Keep pixels inside a two-sided band. Useful when both black and white are background.",
      params: [
        { key: "low", label: "Low", type: "range", min: 0, max: 255, step: 1, value: 94 },
        { key: "high", label: "High", type: "range", min: 0, max: 255, step: 1, value: 150 },
      ],
      mask: true,
    },
    {
      id: "gray",
      label: "Grayscale",
      group: "tone",
      desc: "Collapse RGB to one luminance plane with the Rec. 601 weights.",
    },
    {
      id: "channel",
      label: "RGB channel",
      group: "tone",
      desc: "Show one colour channel as an intensity image, exactly like imshow(R).",
      params: [
        {
          key: "channel",
          label: "Channel",
          type: "select",
          value: 0,
          options: [["Red", 0], ["Green", 1], ["Blue", 2]],
        },
      ],
    },
    {
      id: "hsv",
      label: "HSV channel",
      group: "tone",
      desc: "Hue, saturation and value, separated. Hue is an angle and wraps at red.",
      params: [
        {
          key: "channel",
          label: "Channel",
          type: "select",
          value: 0,
          options: [["Hue", 0], ["Saturation", 1], ["Value", 2]],
        },
      ],
    },
    {
      id: "erode",
      label: "Erode",
      group: "morph",
      desc: "Minimum filter: bright structures shrink, dark gaps grow.",
      params: [
        { key: "shape", label: "Element", type: "select", value: "square", seShape: true },
        { key: "size", label: "Size", type: "select", value: 3, seSize: true },
        { key: "iterations", label: "Passes", type: "select", value: 1, options: [[1, 1], [2, 2], [3, 3]] },
      ],
    },
    {
      id: "dilate",
      label: "Dilate",
      group: "morph",
      desc: "Maximum filter: bright structures grow, small holes close.",
      params: [
        { key: "shape", label: "Element", type: "select", value: "square", seShape: true },
        { key: "size", label: "Size", type: "select", value: 3, seSize: true },
        { key: "iterations", label: "Passes", type: "select", value: 1, options: [[1, 1], [2, 2], [3, 3]] },
      ],
    },
    {
      id: "open",
      label: "Opening",
      group: "morph",
      desc: "Erode, then dilate. Deletes bright specks smaller than the element.",
      params: [
        { key: "shape", label: "Element", type: "select", value: "square", seShape: true },
        { key: "size", label: "Size", type: "select", value: 3, seSize: true },
      ],
    },
    {
      id: "close",
      label: "Closing",
      group: "morph",
      desc: "Dilate, then erode. Fills dark gaps and joins nearby shapes.",
      params: [
        { key: "shape", label: "Element", type: "select", value: "square", seShape: true },
        { key: "size", label: "Size", type: "select", value: 3, seSize: true },
      ],
    },
    {
      id: "gradient",
      label: "Morphological gradient",
      group: "morph",
      desc: "Dilation minus erosion — a band that traces every edge.",
      params: [
        { key: "shape", label: "Element", type: "select", value: "square", seShape: true },
        { key: "size", label: "Size", type: "select", value: 3, seSize: true },
      ],
    },
    {
      id: "tophat",
      label: "Top-hat",
      group: "morph",
      desc: "Source minus opening: lift small bright features off a slow background.",
      params: [
        { key: "shape", label: "Element", type: "select", value: "square", seShape: true },
        { key: "size", label: "Size", type: "select", value: 3, seSize: true },
      ],
    },
    {
      id: "bothat",
      label: "Bottom-hat",
      group: "morph",
      desc: "Closing minus source: isolate small dark gaps.",
      params: [
        { key: "shape", label: "Element", type: "select", value: "square", seShape: true },
        { key: "size", label: "Size", type: "select", value: 3, seSize: true },
      ],
    },
    {
      id: "thin",
      label: "Thinning",
      group: "morph",
      desc: "Zhang–Suen peeling: remove boundary pixels until one-pixel ridges remain.",
      mask: true,
      params: [
        {
          key: "iterations",
          label: "Passes",
          type: "select",
          value: 0,
          options: [["Until stable", 0], [1, 1], [2, 2], [4, 4]],
        },
      ],
    },
    {
      id: "skeleton",
      label: "Skeleton",
      group: "morph",
      desc: "Lantuéjoul's morphological skeleton: erode, open, subtract, repeat.",
      mask: true,
    },
    {
      id: "hitmiss",
      label: "Hit-or-miss",
      group: "morph",
      desc: "Match foreground and background patterns at once — a directional template.",
      mask: true,
      params: [
        {
          key: "preset",
          label: "Template",
          type: "select",
          value: "isolated",
          options: [
            ["Isolated pixel", "isolated"],
            ["Diagonal /", "diagA"],
            ["Diagonal \\", "diagB"],
            ["Horizontal line", "horizontal"],
            ["Vertical line", "vertical"],
          ],
        },
      ],
    },
    {
      id: "fillholes",
      label: "Fill holes",
      group: "morph",
      desc: "Flood the background in from the frame; enclosed dark regions become solid.",
      mask: true,
    },
    {
      id: "clearborder",
      label: "Clear border",
      group: "morph",
      desc: "Delete every connected object that touches the frame.",
      mask: true,
    },
    {
      id: "median",
      label: "Median filter",
      group: "filter",
      desc: "Rank filter. Excellent against salt-and-pepper, and it keeps edges.",
      params: [{ key: "size", label: "Window", type: "select", value: 3, options: [[3, 3], [5, 5], [7, 7]] }],
    },
    {
      id: "average",
      label: "Average filter",
      group: "filter",
      desc: "Box blur. Cheap, but it smears edges and noise alike.",
      params: [{ key: "size", label: "Window", type: "select", value: 3, options: [[3, 3], [5, 5], [7, 7]] }],
    },
    {
      id: "gaussian",
      label: "Gaussian blur",
      group: "filter",
      desc: "A 3×3 Gaussian — gentler than a box, and the first step of Canny.",
    },
    {
      id: "edges",
      label: "Canny edges",
      group: "geometry",
      desc: "Blur, Sobel, non-maximum suppression, hysteresis. Thin binary edges.",
      params: [{ key: "t", label: "High threshold", type: "range", min: 10, max: 200, step: 5, value: 80 }],
    },
    {
      id: "hough",
      label: "Hough lines",
      group: "geometry",
      desc: "Vote every edge pixel into (ρ, θ) space, then draw the strongest lines.",
      params: [
        { key: "t", label: "Edge threshold", type: "range", min: 20, max: 180, step: 5, value: 80 },
        { key: "lines", label: "Lines", type: "range", min: 2, max: 20, step: 1, value: 8 },
      ],
    },
  ];

  var MODULES = [
    {
      id: "colour",
      no: "01",
      title: "Pixels, colour and channels",
      folder: "colourChannels",
      tagline: "Start with matrices, finish with four colour spaces.",
      blurb:
        "MATLAB never sees a picture — it sees a matrix. The first folder moves from building arrays by hand to reading Lena, slicing a single row out of her, and splitting colour into RGB, HSV, Lab and YCbCr. Each view answers a different question: where is the light, where is the colour, and what survives when the colour is thrown away?",
      concepts: ["Matrix indexing", "RGB to grey", "HSV", "Lab and YCbCr", "mesh and slices"],
      tasks: [
        "Build A–F from ranges, ones, zeros, randi and a block assignment; check every size.",
        "Read lena.jpg, convert it with rgb2gray, mesh it, and plot row 10 as a curve.",
        "Zero row 10 and repeat: one line of pixels disappears from both views.",
        "Split Colours.jpg into R, G and B. Which channel carries the hue ramp?",
        "Convert to HSV and inspect hue, saturation and value separately.",
        "Repeat the 4×4 channel grid on lena.bmp, then try Lab and YCbCr.",
      ],
      codeTitle: "calourChannels.m — excerpt",
      code: `lena = imread("lena.jpg");
lenaGray = rgb2gray(lena);

figure
subplot(2,2,1); imshow(lena);           title("Original image")
subplot(2,2,2); imshow(lenaGray);       title("Grayscale image")
subplot(2,2,3); mesh(double(lenaGray)); title("Mesh f(x,y)")
subplot(2,2,4); plot(lenaGray(10,:));   title("Intersection")

colours = imread("Colours.jpg");
R = colours(:,:,1);  G = colours(:,:,2);  B = colours(:,:,3);
coloursHSV = rgb2hsv(colours);
imshow(coloursHSV(:,:,1));   % hue`,
      figure: {
        src: "assets/img/plates/matlab-rgb-channels.png",
        alt: "MATLAB figure showing the colour wheel and its red, green and blue channels.",
        caption: "The original MATLAB session — Figure 9, RGB channel split.",
      },
      presets: [
        { label: "Split Lena into RGB", image: "lena", op: "channel", params: { channel: 0 } },
        { label: "Read the hue channel", image: "colours", op: "hsv", params: { channel: 0 } },
        { label: "Drop to luminance", image: "lena", op: "gray" },
      ],
      files: ["colourChannels/calourChannels.m"],
      note: "lena.jpg, lena.bmp and Colours.jpg are referenced by the script but were missing from the upload. The two that matter here are restored from the course image folder; lena.bmp is the same portrait.",
    },
    {
      id: "morph1",
      no: "02",
      title: "Morphology I — erosion, thinning, reconstruction",
      folder: "MorphologicalOperations",
      tagline: "Take a shape apart one structuring element at a time.",
      blurb:
        "Binary morphology is subtraction by shape. A structuring element is dragged over the image; erosion keeps a pixel only if the whole element fits, dilation if any part of it does. The lab uses that asymmetry to delete diagonals, find isolated pixels, keep vertical strokes and peel a fingerprint down to its ridges.",
      concepts: ["Structuring elements", "Erosion", "Hit-or-miss", "Opening and reconstruction", "Thinning", "Skeleton"],
      tasks: [
        "Erode ertka with a 3×3 square once, twice and three times.",
        "Erode face with [0 0 1; 0 1 0; 1 0 0] and its mirror; each element deletes one diagonal.",
        "Run a hit-or-miss on hom with a plus-shaped foreground and its complement.",
        "Open the document with a 51×1 vertical element, then reconstruct from the opening.",
        "Erode a marker, reconstruct from it, and compare with the opening.",
        "Thin the fingerprint in 1, 2 and infinite passes; skeletonise the bone.",
        "Fill holes, then clear the border, on the same text frame.",
        "Open and close an 11×11 matrix with a 3×3 square; check it against the SE diagram.",
      ],
      codeTitle: "morphologicalOps.m — excerpt",
      code: `ertka = imread("ertka.bmp");
se = strel("square", 3);
e1 = imerode(ertka, se);
e2 = imerode(e1, se);
e3 = imerode(e2, se);

face = imread("face.bmp");
seA = [0 0 1; 0 1 0; 1 0 0];
seB = [1 0 0; 0 1 0; 0 0 1];
faceA = imerode(face, seA);
faceB = imerode(face, seB);

text = imread("text.bmp");
vertical = ones(51,1);
opened = imopen(text, vertical);
recon  = imreconstruct(text, opened);`,
      figure: {
        src: "assets/img/plates/skeleton.png",
        alt: "A bone silhouette beside its one-pixel morphological skeleton.",
        caption: "Reproduced — bone.bmp, before and after skeletonisation.",
      },
      presets: [
        { label: "Keep only vertical stems", image: "doc", op: "open", params: { shape: "vline", size: 51 } },
        { label: "Thin the fingerprint", image: "fingerprint", op: "thin", params: { iterations: 0 } },
        { label: "Skeletonise the bone", image: "bone", op: "skeleton" },
        { label: "Find isolated pixels", image: "hom", op: "hitmiss", params: { preset: "isolated" } },
        { label: "Delete one diagonal", image: "face", op: "hitmiss", params: { preset: "diagA" } },
      ],
      files: ["MorphologicalOperations/morphologicalOps.m"],
      note: "The 51×1 vertical element is the reason the document survives: the stems are long, the serifs are not.",
    },
    {
      id: "morph2",
      no: "03",
      title: "Morphology II — gradients, hats and filters",
      folder: "MorphologicalOperations2",
      tagline: "The same operators, now on grey values and photographs.",
      blurb:
        "Grey-level morphology replaces min and max with neighbourhood minima and maxima, so the same operators become texture tools. The gradient outlines edges, top-hat lifts small bright details off a slow background, and the median filter removes salt-and-pepper without smearing the harbour.",
      concepts: ["Grey morphology", "Morphological gradient", "Top-hat", "Noise", "Median vs average"],
      tasks: [
        "Ferrari: gradient = dilation − erosion; then opening and closing.",
        "Top-hat and bottom-hat the same frame. Which one catches the highlights?",
        "Compare a 3×3 average with a 3×3 median on the noisy harbour.",
        "Run ten 5×5 median passes and watch how long the masts survive.",
        "Work the 3×4 matrix by hand: median, dilation and erosion.",
        "Calculator: 1×71 opening, top-hat, erosion, reconstruction, difference.",
      ],
      codeTitle: "morphOps2.m — excerpt",
      code: `ferrari = rgb2gray(imread("ferrari.bmp"));
se = strel("square", 3);
gradient = imdilate(ferrari,se) - imerode(ferrari,se);
topHat   = imtophat(ferrari, se);
botHat   = imbothat(ferrari, se);

boats = imread("boatsBWNoise.bmp");
average = uint8(filter2(fspecial("average"), boats));
median  = uint8(medfilt2(boats));
for i = 1:10
    boats = uint8(medfilt2(boats, [5 5]));
end`,
      figure: {
        src: "assets/img/plates/median.png",
        alt: "A noisy harbour photograph beside the same frame after a five by five median filter.",
        caption: "Reproduced — salt-and-pepper, then a 5×5 median.",
      },
      presets: [
        { label: "Median the noise away", image: "boatsnoise", op: "median", params: { size: 5 } },
        { label: "Average the noise instead", image: "boatsnoise", op: "average", params: { size: 5 } },
        { label: "Trace the Ferrari with a gradient", image: "ferrari", op: "gradient", params: { size: 3 } },
        { label: "Lift the calculator keys", image: "calculator", op: "tophat", params: { shape: "hline", size: 51 } },
      ],
      files: ["MorphologicalOperations2/morphOps2.m"],
      note: "Averaging is a low-pass filter: it removes noise and detail together. The median is a rank filter, so a few extreme values cannot drag the result.",
    },
    {
      id: "hough",
      no: "04",
      title: "Hough transform — points into lines",
      folder: "HoughTransform",
      tagline: "Every edge pixel votes for every line it could belong to.",
      blurb:
        "A line is a point in (ρ, θ) space. Each edge pixel votes for all the lines that could pass through it, and the accumulator's peaks are the lines that many pixels agree on. The lab starts with hand-placed points, then moves to squares, a house, and a photograph of tiled squares.",
      concepts: ["ρ = x cos θ + y sin θ", "Accumulator", "Peak finding", "Canny edges", "Line segments"],
      tasks: [
        "Place (2,2), (4,4), (8,8) in a 10×10 frame; transform with ρ = 0.1 and θ = 0.5°.",
        "Add (9,9) and (10,10); find the strongest accumulator cell.",
        "Turn that (ρ, θ) back into a line and overlay it on the points.",
        "Repeat with three points and draw the three lines in three colours.",
        "squares.png: Canny → Hough → 8 peaks → houghlines; overlay the segments.",
        "house.png at Canny 0.2 with 25 peaks; then real_squares.png through close → Canny → dilate → 60 peaks.",
      ],
      codeTitle: "hough.m — excerpt",
      code: `A = zeros(10,10);
A(2,2) = 1; A(4,4) = 1; A(8,8) = 1;
[H, theta, rho] = hough(A, "RhoResolution", 0.1, ...
                           "ThetaResolution", 0.5);

[~, i] = max(H(:));
[row, col] = ind2sub(size(H), i);
lineRho = rho(row); lineTheta = theta(col);

x = 0:0.1:10;
y = (lineRho - x*cosd(lineTheta)) / sind(lineTheta);
plot(x + 1, y + 1, "r", "LineWidth", 2);`,
      figure: {
        src: "assets/img/plates/hough-house.png",
        alt: "A grey house photograph beside the same image with red Hough lines over the roof and walls.",
        caption: "Reproduced — Canny edges and Hough lines on house.png.",
      },
      presets: [
        { label: "Vote on the synthetic squares", image: "squares", op: "hough", params: { t: 80, lines: 8 } },
        { label: "Find the rooflines", image: "house", op: "hough", params: { t: 60, lines: 12 } },
        { label: "Perspective squares, 16 lines", image: "realsquares", op: "hough", params: { t: 70, lines: 16 } },
        { label: "Look at the edge map first", image: "house", op: "edges", params: { t: 60 } },
      ],
      files: ["HoughTransform/hough.m"],
      note: "The bench uses a 1° θ step and a 1-pixel ρ step on a downscaled copy, then maps the lines back — the same idea as the lab's RhoResolution and ThetaResolution arguments.",
    },
    {
      id: "matching",
      no: "05",
      title: "Recognition by circularity",
      folder: "objectMatching",
      tagline: "One number per shape, three models, eighteen queries.",
      blurb:
        "The classifier is almost embarrassingly small: measure each shape with one scalar, compare it to three models, take the nearest. Circularity here is 2√(πA)/L, where L is the longest chord between boundary pixels. It ignores orientation, colour and holes — and still separates apples, bells and hammers.",
      concepts: ["Connected components", "Boundary", "Longest chord", "Nearest neighbour", "Scale invariance"],
      tasks: [
        "Write circularity.m: Rc = 2√(πA)/L with L the longest boundary chord.",
        "Compute w for the apple, bell and hammer models.",
        "Measure all 18 queries and choose the nearest w.",
        "Inspect the six of each class; notice what the scalar cannot see.",
      ],
      codeTitle: "circularity.m and the classifier",
      code: `function Rc = circularity(A)
    gray = logical(A);
    area = sum(gray(:));
    edgeImage = edge(gray);
    [rows, cols] = find(edgeImage);
    L = 0;
    for i = 1:numel(rows)
        for j = i+1:numel(rows)
            d = hypot(rows(i)-rows(j), cols(i)-cols(j));
            L = max(L, d);
        end
    end
    Rc = 2 * (sqrt(area) / L * sqrt(pi));
end

w = [circularity(apple) circularity(bell) circularity(hammer)];
[~, I] = min(abs(w - circularity(query)));`,
      figure: {
        src: "assets/img/plates/models.png",
        alt: "Silhouettes of an apple, a bell and a hammer.",
        caption: "The three models — apple, bell, hammer.",
      },
      presets: [{ label: "Run the classifier live", action: "classify" }],
      files: ["objectMatching/circularity.m", "objectMatching/objectMatching.m"],
      note: "The bench measures the largest connected component of each frame. Rc is scale-invariant: area and L both grow linearly with the shape.",
    },
    {
      id: "binary",
      no: "06",
      title: "Binarization — global, adaptive, band-pass",
      folder: "Binarization",
      tagline: "One threshold is a decision. Real light makes it hard.",
      blurb:
        "Thresholding looks like a one-line problem until the light changes. The lab runs manual cuts, Otsu, Kittler and Yen on the same frames, repeats the exercise on a gradient background where global methods collapse, and finishes with a two-sided band that isolates Bart from his backdrop.",
      concepts: ["Otsu", "Kittler", "Yen", "Adaptive threshold", "Illumination", "Band-pass"],
      tasks: [
        "Manual cut: 97/255 in the report, 80/255 in the script. Compare the masks.",
        "Otsu, Kittler and Yen on the flat-background coin frame.",
        "Repeat on coins_grad, then add adaptthresh at three sensitivities.",
        "Bart: keep 94 ≤ value ≤ 150 and discard everything else.",
        "Try shapes 1–4, objects, catalogue, text and handwriting.",
      ],
      codeTitle: "binarization.m — excerpt",
      code: `coins = imread("coins.png");
manual = imbinarize(coins, 97/255);

T1 = graythresh(coins);          % Otsu
T2 = clusterKittler(coins)/255;  % Kittler
T3 = entropyYen(coins)/255;      % Yen
bw1 = imbinarize(coins, T1);
bw2 = imbinarize(coins, T2);
bw3 = imbinarize(coins, T3);

grad = imread("coins_grad.png");
Ta = adaptthresh(grad, 0.5);
bwA = imbinarize(grad, Ta);

bart = imread("bart.bmp");
band = (bart >= 94) & (bart <= 150);`,
      figure: {
        src: "assets/img/plates/lab8-02.png",
        alt: "MATLAB report plate comparing Otsu, Kittler and Yen binarizations of coins.",
        caption: "Lab 8 report — Otsu, Kittler and Yen on coins.png.",
      },
      presets: [
        { label: "Otsu on the coins", image: "coins", op: "otsu" },
        { label: "Adaptive on the gradient", image: "coins", op: "adaptive", params: { window: 51, offset: 10 } },
        { label: "Bart, 94–150", image: "bart", op: "band", params: { low: 94, high: 150 } },
        { label: "Kittler on a hard frame", image: "uniform", op: "kittler" },
        { label: "Yen on the shapes", image: "noise", op: "yen" },
      ],
      files: ["Binarization/binarization.m", "Binarization/clusterKittler.m", "Binarization/entropyYen.m"],
      note: "coins.png is still missing from the repository; its report output survives in the plates. coins_grad.png is the live stand-in, and the archive's Kittler implementation genuinely returns an all-black mask on that histogram — the report records the same failure.",
    },
  ];

  var REFERENCE = [
    {
      tag: "Colour",
      title: "Luminance",
      body: "The single plane that most processing starts from. Rec. 601 weights match MATLAB's rgb2gray.",
      formula: "Y = 0.2989 R + 0.5870 G + 0.1140 B",
      matlab: "g = rgb2gray(img);",
    },
    {
      tag: "Colour",
      title: "Hue, saturation, value",
      body: "Hue becomes undefined for grey pixels; saturation is the distance from grey; value is the maximum channel.",
      formula: "H = 60° · f(R,G,B),  S = Δ / max,  V = max",
      matlab: "hsv = rgb2hsv(img);",
    },
    {
      tag: "Threshold",
      title: "Otsu",
      body: "Choose the cut that maximises the variance between the two classes. No parameters, one histogram.",
      formula: "σ²<sub>b</sub>(T) = ω<sub>0</sub>ω<sub>1</sub>[μ<sub>0</sub>(T) − μ<sub>1</sub>(T)]²",
      matlab: "T = graythresh(g); bw = imbinarize(g, T);",
    },
    {
      tag: "Threshold",
      title: "Kittler",
      body: "The archive's minimum-error criterion. It can degenerate when a class has near-zero variance — the report shows exactly that.",
      formula: "J(T) = 1 + 2[ω<sub>0</sub>log σ<sub>0</sub> + ω<sub>1</sub>log σ<sub>1</sub>] − 2[ω<sub>0</sub>log ω<sub>0</sub> + ω<sub>1</sub>log ω<sub>1</sub>]",
      matlab: "T = clusterKittler(g)/255;",
    },
    {
      tag: "Threshold",
      title: "Yen entropy",
      body: "Maximise the sum of the two class entropies. More tolerant of uneven class sizes than Otsu.",
      formula: "H(T) = −log Σ (p<sub>i</sub>/P<sub>T</sub>)² − log Σ (p<sub>i</sub>/(1−P<sub>T</sub>))²",
      matlab: "T = entropyYen(g)/255;",
    },
    {
      tag: "Threshold",
      title: "Adaptive threshold",
      body: "Threshold each pixel against a local mean instead of one global number. The window sets the scale of the lighting it can ignore.",
      formula: "b(x,y) = 1  if  f(x,y) > m(x,y) − C",
      matlab: "Ta = adaptthresh(g, 0.5);",
    },
    {
      tag: "Morphology",
      title: "Erosion and dilation",
      body: "Drag the structuring element B over the image. Erosion takes the minimum under B, dilation the maximum.",
      formula: "(f ⊖ B)(x) = min<sub>b∈B</sub> f(x+b),  (f ⊕ B)(x) = max<sub>b∈B</sub> f(x+b)",
      matlab: "imerode(g, se); imdilate(g, se);",
    },
    {
      tag: "Morphology",
      title: "Opening and closing",
      body: "Opening removes bright details smaller than B; closing removes dark details smaller than B. Both are idempotent.",
      formula: "f ∘ B = (f ⊖ B) ⊕ B,  f • B = (f ⊕ B) ⊖ B",
      matlab: "imopen(g, se); imclose(g, se);",
    },
    {
      tag: "Morphology",
      title: "Top-hat and bottom-hat",
      body: "Differences against the opened and closed image. They isolate features smaller than the element, independent of slow background changes.",
      formula: "T<sub>hat</sub> = f − (f ∘ B),  B<sub>hat</sub> = (f • B) − f",
      matlab: "imtophat(g, se); imbothat(g, se);",
    },
    {
      tag: "Morphology",
      title: "Hit-or-miss",
      body: "One template for the foreground, one for the background. The intersection marks exact pattern matches.",
      formula: "A ⊛ (B<sub>1</sub>, B<sub>2</sub>) = (A ⊖ B<sub>1</sub>) ∩ (A<sup>c</sup> ⊖ B<sub>2</sub>)",
      matlab: "bwhitmiss(A, B1, B2);",
    },
    {
      tag: "Morphology",
      title: "Thinning",
      body: "Peel boundary pixels while preserving connectivity. Zhang–Suen deletes in two directional sub-passes until nothing changes.",
      formula: "A ⊗ B = A − (A ⊛ B)",
      matlab: "bwmorph(A, \"thin\", Inf);",
    },
    {
      tag: "Morphology",
      title: "Skeleton",
      body: "Lantuéjoul's construction: subtract each opening from the current mask, then erode. The union is the skeleton.",
      formula: "S(A) = ⋃<sub>k</sub> [ (A ⊖ kB) − ((A ⊖ kB) ∘ B) ]",
      matlab: "bwmorph(A, \"skeleton\", Inf);",
    },
    {
      tag: "Geometry",
      title: "Hough transform",
      body: "Every edge point votes for all lines through it. A line in the image becomes a peak in (ρ, θ).",
      formula: "ρ = x cos θ + y sin θ",
      matlab: "[H,T,R] = hough(edge(g,\"canny\"));",
    },
    {
      tag: "Geometry",
      title: "Circularity",
      body: "One scalar per shape: area against the longest boundary chord. Scale-invariant, orientation-blind.",
      formula: "R<sub>c</sub> = 2√(πA) / L",
      matlab: "Rc = 2 * (sqrt(area) / L * sqrt(pi));",
    },
  ];

  var GALLERY = [
    {
      src: "assets/img/plates/lab8-01.png",
      tag: "Lab 8 · report",
      caption: "Manual cut at 97/255, with the coin histogram above it.",
      alt: "Coins, their histogram and a manual binarization from the Lab 8 report.",
    },
    {
      src: "assets/img/plates/lab8-02.png",
      tag: "Lab 8 · report",
      caption: "Otsu, Kittler and Yen on the flat-background coin frame. All three survive.",
      alt: "Four MATLAB panels comparing Otsu, Kittler and Yen binarizations of coins.",
    },
    {
      src: "assets/img/plates/lab8-03.png",
      tag: "Lab 8 · report",
      caption: "Same methods under a lighting ramp. Global cuts collapse; the Kittler mask goes black.",
      alt: "MATLAB panels showing global binarization failing on a gradient background.",
    },
    {
      src: "assets/img/plates/lab8-04.png",
      tag: "Lab 8 · report",
      caption: "Adaptive thresholds on the gradient frame — the coins return.",
      alt: "MATLAB panels of adaptive thresholding recovering coins under a gradient.",
    },
    {
      src: "assets/img/plates/lab8-05.png",
      tag: "Lab 8 · report",
      caption: "Bart isolated with a band-pass: keep only 94 ≤ value ≤ 150.",
      alt: "Bart, his histogram, and a band-pass binarization.",
    },
    {
      src: "assets/img/plates/matlab-rgb-channels.png",
      tag: "MATLAB session",
      caption: "Figure 9 — the colour wheel split into red, green and blue.",
      alt: "A MATLAB figure with the colour wheel and its three channels.",
    },
    {
      src: "assets/img/plates/matlab-lena-analysis.png",
      tag: "MATLAB session",
      caption: "Lena as a grey surface, with row 10 plotted as a one-dimensional signal.",
      alt: "A MATLAB figure with Lena, a mesh plot and a row slice.",
    },
    {
      src: "assets/img/plates/global-vs-adaptive.png",
      tag: "Reproduced",
      caption: "Coins under a ramp: original, global Otsu, adaptive mean. One cut cannot follow the light.",
      alt: "Coins, global Otsu threshold and adaptive mean threshold side by side.",
    },
    {
      src: "assets/img/plates/skeleton.png",
      tag: "Reproduced",
      caption: "Bone → morphological skeleton. Spurs are part of the construction, not a bug.",
      alt: "A bone silhouette and its skeleton.",
    },
    {
      src: "assets/img/plates/hough-house.png",
      tag: "Reproduced",
      caption: "House → Canny → Hough. The roof, eaves and window edges become peaks.",
      alt: "A house and the same house with red Hough lines.",
    },
    {
      src: "assets/img/plates/median.png",
      tag: "Reproduced",
      caption: "Salt-and-pepper on the harbour, and the same frame after a 5×5 median.",
      alt: "A noisy harbour photograph and its median-filtered version.",
    },
    {
      src: "assets/img/plates/models.png",
      tag: "Reproduced",
      caption: "The three models. Apple ≈ 2.97, bell ≈ 2.28, hammer ≈ 1.14.",
      alt: "Silhouettes of an apple, a bell and a hammer.",
    },
  ];

  window.DIP_CONTENT = {
    groups: [
      { id: "threshold", label: "Thresholding" },
      { id: "tone", label: "Tone & colour" },
      { id: "morph", label: "Morphology" },
      { id: "filter", label: "Filtering" },
      { id: "geometry", label: "Geometry" },
    ],
    ops: OPS,
    modules: MODULES,
    reference: REFERENCE,
    gallery: GALLERY,
    provenance:
      "The repository arrived as a MATLAB upload: six topic folders, nine scripts and their bitmaps. The bench reimplements the operators in plain JavaScript, runs them on the same images, and keeps the original scripts and the Lab 8 report beside it.",
  };
})();
