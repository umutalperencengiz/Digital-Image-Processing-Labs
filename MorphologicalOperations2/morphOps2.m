%% part 1 a
ferrariImage = rgb2gray(imread("ferrari.bmp"));
se1 = strel("square",3);
ferrariImageErosion = imerode(ferrariImage,se1);
ferrariImageDilation = imdilate(ferrariImage,se1);
ferrariImageGradient = ferrariImageDilation - ferrariImageErosion;
figure
subplot(2,2,1)
imshow(ferrariImage)
title("Original Image")

subplot(2,2,2)
imshow(ferrariImageErosion)
title("Erosion")

subplot(2,2,3)
imshow(ferrariImageDilation)
title("Dilation")

subplot(2,2,4)
imshow(ferrariImageGradient)
title("Morphological gradient ")

%% part 1 b
ferrariOpened = imopen(ferrariImage,se1);
ferrariClosed = imclose(ferrariImage,se1);
figure
subplot(3,1,1)
imshow(ferrariImage)
title("Original Image")

subplot(3,1,2)
imshow(ferrariOpened)
title("Opening")

subplot(3,1,3)
imshow(ferrariClosed)
title("Closing")

%% part 1 c
ferrariTopHat = imtophat(ferrariImage,se1);
ferrariBotHat = imbothat(ferrariImage,se1);

figure
subplot(3,1,1)
imshow(ferrariImage)
title("Original Image")

subplot(3,1,2)
imshow(ferrariTopHat)
title("Top Hat")

subplot(3,1,3)
imshow(ferrariBotHat)
title("Bot Hat")

%% part 2 
boatNoisyImage = imread("boatsBWNoise.bmp");
averageFilter = fspecial("average");
boatNoisyImageAverage = uint8(filter2(averageFilter,boatNoisyImage));
boatNoisyImageMedian = uint8(medfilt2(boatNoisyImage));

figure
subplot(3,1,1)
imshow(boatNoisyImage)
title("Original Image")

subplot(3,1,2)
imshow(boatNoisyImageAverage)
title("Averaging Filtering")

subplot(3,1,3)
imshow(boatNoisyImageMedian)
title("Median")

%% part 3 
boatNoisyImageMedian10 = imread("boatsBW.bmp");
figure
subplot(2,6,1)
imshow(boatNoisyImageMedian10)
title("Original Image")
for i = 1:10 
    boatNoisyImageMedian10 = uint8(medfilt2(boatNoisyImageMedian10,[5, 5]));
    subplot(2,6,i+1)
    imshow(boatNoisyImageMedian10)
    title([i,".Median Fıltering"])
end

%% part 4
 A = [10 20 30 40; 110 120 130 140; 256 256 0 200] ;
 Amedian = medfilt2(A,[3,3]);
 se2 = strel("rectangle",[3,3]);
 
 Adilate = imdilate(A,se2);
 Aerose = imerode(A,se2);
 figure 
 subplot(2,2,1)
 imshow(A)
 title("Original Image")

 subplot(2,2,2)
 imshow(Amedian)
 title("Median filtering")

 subplot(2,2,3)
 imshow(Adilate)
 title("Dilation")

subplot(2,2,4)
imshow(Aerose)
title("Erosion")



%% part 5
calculator = imread("calculator.bmp");
se3 = strel("rectangle", [1, 71]);
calculatorOpened = imopen(calculator, se3);
calculatorOtopHated = imsubtract(calculator,calculatorOpened);
calculatorEroded = imerode(calculator, se3);
calculatlrReconstructed = imreconstruct(calculatorEroded, calculator);

subplot(3,2,1)
imshow(calculator)
title("Original Image")

subplot(3,2,2)
imshow(calculatorOpened)
title("Opening")

subplot(3,2,3)
imshow(calculatorOtopHated)
title("Top-hat (difference: original - opening)")

subplot(3,2,4)
imshow(calculatorEroded)
title("Erosion")

subplot(3,2,5)
imshow(calculatlrReconstructed)
title("Reconstructed")

subplot(3,2,6)
imshow(imsubtract(calculator, calculatlrReconstructed))
title("Difference: original - reconstructed")