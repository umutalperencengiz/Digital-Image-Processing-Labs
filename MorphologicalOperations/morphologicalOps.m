%% part1
%%part 1.a
ertka = imread("ertka.bmp");
se1a = strel("square",3);
ertkaSingle = imerode(ertka,se1a);
ertkaDouble = imerode(ertkaSingle,se1a);
ertkaTriple =  imerode(ertkaDouble,se1a);
figure
subplot(221)
imshow(ertka)
title("Original Image")

subplot(222)
imshow(ertkaSingle)
title("Single Erosion")

subplot(223)
imshow(ertkaDouble)
title("Double Erosion")

subplot(224)
imshow(ertkaTriple)
title("Triple Erosion")

%% part1.b
face = imread("face.bmp");
se1b1 = [0 0 1; 0 1 0; 1 0 0];
se1b2 = [1 0 0; 0 1 0; 0 0 1];
faceFirst = imerode(face,se1b1);
faceSecond = imerode(face,se1b2);
figure
subplot(311)
imshow(face)
title("Original Image")

subplot(312)
imshow(faceFirst)
title("Remove lines /")

subplot(313)
imshow(faceSecond)
title("Remove lines \\")

%% part 2 
hom = imread("hom.bmp");
se2= [0 1 0; 1 1 1; 0 1 0];
se2C= ~[0 1 0; 1 1 1; 0 1 0];

homHitOrMiss =bwhitmiss(hom,se2,se2C);  
figure
subplot(211)
imshow(hom)
title("Original Image")

subplot(212)
imshow(homHitOrMiss)
title("After hit or miss transform ")

%% part3
text = imread("text.bmp");
verticalMask = ones(51,1);
openedImage = imopen(text, verticalMask);
firstReconstruction = imreconstruct(text, openedImage);
erodedText = imerode(text, verticalMask);
secondReconstruction = imreconstruct(erodedText,text);
figure
subplot(211)
imshow(text,[]);
title("original Image")
subplot(212)
imshow(firstReconstruction)
title("Opening(only vertical parts of letters)")

figure
subplot(131)
imshow(text)
title("Original image (also used as the mask image) ")

subplot(132)
imshow(erodedText)
title('Eroded Image (Marker)')

subplot(133)
imshow(secondReconstruction)
title("Morphological Reconstruction Result")

%% part 4 a
fingerprintImage = imread('fingerprint.bmp');
thinnedImageOnce = bwmorph(fingerprintImage,"thin",1);
thinnedImageTwice = bwmorph(fingerprintImage, 'thin', 2);
thinnedImageInf = bwmorph(fingerprintImage, 'thin', Inf);
figure
subplot(2, 2, 1)
imshow(fingerprintImage)
title('Original Image')


subplot(2, 2, 2)
imshow(thinnedImageOnce)
title('Thinning Once')


subplot(2, 2, 3)
imshow(thinnedImageTwice)
title('Thinning Twice')


subplot(2, 2, 4)
imshow(thinnedImageInf)
title('Thinning Until It Is Possible')

%% part 4 b
boneImage = imread("bone.bmp");
skelBone = bwmorph(boneImage,"skeleton",Inf);
figure
subplot(2, 2, 1)
imshow(boneImage)
title('Original Image')

subplot(2, 2, 2)
imshow(skelBone)
title('Skeleton')
%% part 4 c
filledHolesText = imfill(text,"holes");
figure 
subplot(2,1,1)
imshow(text)
title("Original Image")

subplot(2,1,2)
imshow(filledHolesText)
title("Image with holes filled")
%% part 4 d 
borderCleanedText = imclearborder(text);
figure 
subplot(2,1,1)
imshow(text)
title("Original Image")

subplot(2,1,2)
imshow(borderCleanedText)
title("Image with cleared border ")
%% part 5 
table = zeros(11,11);
table(4:9 ,4:9) = 1;
table(4:6, 6 : 7 ) = 0;
table(9:10 , 6:7) = 1;
se5 = strel("square", 3);
tableEroded = imerode(table,se5);
openedImageTable = imdilate(tableEroded, se5); %% imopen
dilatedImage = imdilate(table,se5);
dilated2erotedImage = imerode(dilatedImage,se5); 

figure
subplot(2,3,1)
imagesc(table);
colormap('gray');
title("Original Image")

subplot(2,3,2)
imagesc(tableEroded)
colormap('gray');
title("Eroded Image")

subplot(2,3,3)
imagesc(openedImageTable)
colormap('gray');
title("Erosion -> Dilation (Opening)")

subplot(2,3,5)
imagesc(dilatedImage)
colormap('gray');
title("Dilated Image")

subplot(2,3,6)
imagesc(dilated2erotedImage)
colormap("gray")
title("Dilation  erosion (Closing) ")









