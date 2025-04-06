%% part 1 a
A = zeros(10,10);
A(2,2) = 1;
A(4,4) = 1;
A(8,8) = 1;
[Ahough,A_theta,A_roh] = hough(A,"RhoResolution",0.1,"ThetaResolution",0.5);
figure
subplot(2,2,1)
imagesc(A)
title("Original Image")

subplot(2,2,2)
imshow(Ahough,[])
title("Ahough with RhoResolution,0.1,Theta,0.5")

A(9,9) = 1;
A(10,10) = 1;
[Ahough2,theta,rho] = hough(A,"RhoResolution",0.1,"ThetaResolution",0.5);

subplot(2,2,3)
imagesc(A)
title("New A")

subplot(2,2,4)
imshow(Ahough2,[])
title("A(9,9) and A(10,10) added")
%% 1 b
[~, maxIndex] = max(Ahough2(:));
[row, col] = ind2sub(size(Ahough2), maxIndex);

rho_max = rho(row);
theta_max = theta(col);

x = 0:0.1:10;
y = (rho_max - x*cosd(theta_max)) / sind(theta_max);

figure;
imagesc(A);
title('Modified Image A');
axis equal;
hold on;

plot(x + 1, y + 1, 'r', 'LineWidth',2);
hold off;
%% part 2 
B = zeros(10,10);
[B(4,3),B(3,7),B(7,5)] = deal(1);
[Bhough,B_theta,B_roh] = hough(B,"RhoResolution",0.1,"ThetaResolution",0.5);
figure
subplot(3,1,1)
imagesc(B)
title("Original Image")

subplot(3,1,2)
imshow(Bhough,[])
title("Hough trasnform")


rho1B = rho(192);
theta1B = theta(234);
y1B = (rho1B - x*cosd(theta1B)) / sind(theta1B);

theta2B = theta(114);
rho2B = rho(129);
y2B = (rho2B - x*cosd(theta2B)) / sind(theta2B);

theta3B = theta(332);
rho3B = rho(163);
y3B = (rho3B - x*cosd(theta3B)) / sind(theta3B);


subplot(3,1,3)
imagesc(B);
title('Modified Image A');
axis equal;
hold on;
plot(x + 1, y1B + 1, 'r', 'LineWidth',2);
plot(x + 1 , y2B + 1 , 'b',"LineWidth",2);
plot(x + 1, y3B+ 1,"g","LineWidth",2);
hold off;

%% part 3 
squareImage = imread("squares.png");

squareImageEdge = edge(squareImage,"canny");

figure
subplot(1,3,1)
imshow(squareImage)
title("Original Image")

subplot(1,3,2)
imshow(squareImageEdge)
title("Edges")

[squareImageHough1,squareTheta1,squareRho1] =hough(squareImageEdge);

subplot(1,3,3)
imshow(squareImageHough1, [], 'XData', squareTheta1, 'YData', squareRho1, 'InitialMagnification', 'fit');
title("Hough Space",[])

figure
peaks = houghpeaks(squareImageHough1, 8, 'NHoodSize', [19 19]);
subplot(1,3,1)
imshow(squareImage,[]);
title("Original image squares.png with houghlines superimposed")
hold on;

% Find peaks in Hough space
lines = houghlines(squareImageEdge, squareTheta1, squareRho1, peaks);
for k = 1:length(lines)
    xy = [lines(k).point1; lines(k).point2];
    plot(xy(:, 1), xy(:, 2), 'LineWidth', 2, 'Color', 'r');
end

hold off;

subplot(1,3,2)
imshow(squareImageEdge,[])
title("Edge")

subplot(1,3,3)
imshow(squareImageHough1, [], 'XData', squareTheta1, 'YData', squareRho1, 'InitialMagnification', 'fit');
title("Hough space with maxima marked by ‘o’ ")
hold on;
plot(squareTheta1(peaks(:, 2)), squareRho1(peaks(:, 1)), 'o', 'MarkerSize', 15);
hold off;
%% part 4
houseImage = imread("house.png");
houseImageEdge = edge(houseImage,"canny",0.2);

[houseHough,houseTheta,houseRho] = hough(houseImageEdge);
housepeaks = houghpeaks(houseHough,25,"NHoodSize",[25 25]);
houseLines = houghlines(houseImage,houseTheta,houseRho,housepeaks);
figure
subplot(2,2,1)
imshow(houseImage,[]);
title("Original Image")

subplot(2,2,2)
imshow(houseImage);
title("Original image house.png with houghlines superimposed")
axis on ; axis normal; hold on;
for k = 1:length(houseLines)
    houseXY = [houseLines(k).point1; houseLines(k).point2];
    plot(houseXY( :,1),houseXY(:, 2),"LineWidth",2,"Color","r");
end
hold off

subplot(2,2,3)
imshow(houseImageEdge);
title("Edge")

subplot(2,2,4)
imshow(houseHough,[],"Xdata",houseTheta,"Ydata", houseRho,"InitialMagnification","fit")
title("Hough space with maxima marked by ‘o’")
axis on ; axis normal ; hold on;
plot(houseTheta(housepeaks(:, 2)), houseRho(housepeaks(:, 1)), 'o', 'MarkerSize', 10);
hold off;

%% part 5 
se = strel("rectangle", [8 8]);
realSquares = imread("real_squares.png");
realSquaresBinary = imbinarize(realSquares,0.15);
realSquaresClosed = imclose(realSquaresBinary, se);
realSquaresEdge = edge(realSquaresClosed, "canny");
realSquaresDilate = bwmorph(realSquaresEdge, "dilate");

[rHough, rTheta, rRho] = hough(realSquaresDilate);
rPeaks = houghpeaks(rHough, 60, "NHoodSize", [25, 25]);
rLines = houghlines(realSquaresDilate, rTheta, rRho, rPeaks);

figure
subplot(3, 1, 1)
imshow(realSquaresDilate);
title("Thinned Edge Image");

subplot(3, 1, 2)
imshow(realSquares);
title("Original Image with Hough Lines");
axis on; axis normal; hold on;

for k = 1:length(rLines)
    rXY = [rLines(k).point1; rLines(k).point2];
    plot(rXY(:, 1), rXY(:, 2), "LineWidth", 2, "Color", "r");
end
hold off;

subplot(3,1,3)
imshow(rHough,[],"Xdata",rTheta,"Ydata", rRho,"InitialMagnification","fit")
axis on; axis normal ; hold on;
plot(rTheta(rPeaks(:, 2)),rRho(rPeaks(:,1)),"o","MarkerSize",10);
hold off;
